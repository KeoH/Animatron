use std::collections::BTreeMap;
use serde::{Deserialize, Serialize};
use crate::math::{InheritMode, Mat2x3, Transform2D, distance_point_to_segment};

/// Layout plano de vértice compartido por memoria lineal WASM -> WebGL2:
/// `[x, y, u, v, r, g, b, a]` = 8 floats (32 bytes).
pub const FLOATS_PER_VERTEX: usize = 8;

/// Layout plano de hueso para overlay vectorial WASM -> Canvas2D:
/// `[wx, wy, tip_x, tip_y, r, g, b, a, length, flags]` = 10 floats.
/// `flags`: bit 0 = selected, bit 1 = hovered.
pub const FLOATS_PER_BONE_OVERLAY: usize = 10;

/// Layout plano de lote de renderizado (`u32`):
/// `[blend_mode, index_offset, index_count]` = 3 u32s.
pub const U32S_PER_BATCH: usize = 3;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BlendMode {
    #[default]
    Normal,
    Additive,
    Multiply,
}

impl BlendMode {
    pub fn as_u32(self) -> u32 {
        match self {
            Self::Normal => 0,
            Self::Additive => 1,
            Self::Multiply => 2,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BoneData {
    pub name: String,
    pub parent: Option<usize>,
    pub length: f32,
    pub setup: Transform2D,
    pub inherit: InheritMode,
    pub color: [f32; 4],
}

#[derive(Debug, Clone)]
pub struct Bone {
    pub local: Transform2D,
    pub world: Mat2x3,
}

impl Bone {
    pub fn from_data(data: &BoneData) -> Self {
        Self {
            local: data.setup,
            world: Mat2x3::IDENTITY,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegionAttachment {
    pub name: String,
    pub path: String,
    pub local: Transform2D,
    pub width: f32,
    pub height: f32,
    pub color: [f32; 4],
    pub uvs: [f32; 8],
}

impl RegionAttachment {
    pub fn new(
        name: impl Into<String>,
        path: impl Into<String>,
        width: f32,
        height: f32,
        color: [f32; 4],
    ) -> Self {
        Self {
            name: name.into(),
            path: path.into(),
            local: Transform2D::default(),
            width,
            height,
            color,
            uvs: [0.0, 0.0, 1.0, 0.0, 1.0, 1.0, 0.0, 1.0],
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SlotData {
    pub name: String,
    pub bone_index: usize,
    pub color: [f32; 4],
    pub blend_mode: BlendMode,
    pub attachment: Option<String>,
}

#[derive(Debug, Clone)]
pub struct Slot {
    pub color: [f32; 4],
    pub attachment: Option<String>,
}

impl Slot {
    pub fn from_data(data: &SlotData) -> Self {
        Self {
            color: data.color,
            attachment: data.attachment.clone(),
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkeletonData {
    pub name: String,
    pub bones: Vec<BoneData>,
    pub slots: Vec<SlotData>,
    /// Mapa determinista de `RegionAttachment` por nombre lógico.
    pub regions: BTreeMap<String, RegionAttachment>,
}

#[derive(Debug, Default)]
pub struct RenderBuffers {
    pub vertices: Vec<f32>,
    pub indices: Vec<u16>,
    /// `[blend_mode, index_offset, index_count]` por lote.
    pub batches: Vec<u32>,
    /// `[wx, wy, tip_x, tip_y, r, g, b, a, length, flags]` por hueso.
    pub bones_overlay: Vec<f32>,
}

impl RenderBuffers {
    pub fn clear(&mut self) {
        self.vertices.clear();
        self.indices.clear();
        self.batches.clear();
        self.bones_overlay.clear();
    }

    pub fn batch_count(&self) -> usize {
        self.batches.len() / U32S_PER_BATCH
    }
}

#[derive(Debug, Clone)]
pub struct Skeleton {
    pub data: SkeletonData,
    pub bones: Vec<Bone>,
    pub slots: Vec<Slot>,
    pub draw_order: Vec<usize>,
}

impl Skeleton {
    pub fn new(data: SkeletonData) -> Self {
        let bones = data.bones.iter().map(Bone::from_data).collect();
        let slots = data.slots.iter().map(Slot::from_data).collect();
        let draw_order = (0..data.slots.len()).collect();
        let mut skel = Self {
            data,
            bones,
            slots,
            draw_order,
        };
        skel.update_world_transforms();
        skel
    }

    pub fn set_to_setup_pose(&mut self) {
        for (bone, data) in self.bones.iter_mut().zip(self.data.bones.iter()) {
            bone.local = data.setup;
        }
        for (slot, data) in self.slots.iter_mut().zip(self.data.slots.iter()) {
            slot.color = data.color;
            slot.attachment = data.attachment.clone();
        }
        self.draw_order = (0..self.data.slots.len()).collect();
        self.update_world_transforms();
    }

    /// Evalúa matrices mundiales 2x3 en orden topológico estricto respetando `InheritMode`.
    pub fn update_world_transforms(&mut self) {
        for i in 0..self.bones.len() {
            let parent_mat = self.data.bones[i].parent.map(|p| self.bones[p].world);
            let inherit = self.data.bones[i].inherit;
            let local = self.bones[i].local;
            self.bones[i].world = Mat2x3::compose_with_inherit(parent_mat.as_ref(), &local, inherit);
        }
    }

    /// Genera buffers planos contiguos para WebGL2 (con batching automático por `BlendMode`)
    /// y buffer de overlay vectorial de huesos.
    pub fn build_render_buffers(
        &self,
        out: &mut RenderBuffers,
        selected_bone: Option<usize>,
        hovered_bone: Option<usize>,
    ) {
        out.clear();

        let mut current_blend: Option<u32> = None;
        let mut batch_index_start: u32 = 0;

        for &slot_idx in &self.draw_order {
            let Some(slot) = self.slots.get(slot_idx) else { continue };
            let Some(slot_data) = self.data.slots.get(slot_idx) else { continue };
            let Some(att_name) = slot.attachment.as_deref() else { continue };
            let Some(region) = self.data.regions.get(att_name) else { continue };
            let Some(bone) = self.bones.get(slot_data.bone_index) else { continue };

            let blend = slot_data.blend_mode.as_u32();
            if let Some(prev_blend) = current_blend {
                if prev_blend != blend {
                    let count = out.indices.len() as u32 - batch_index_start;
                    if count > 0 {
                        out.batches.extend_from_slice(&[prev_blend, batch_index_start, count]);
                    }
                    batch_index_start = out.indices.len() as u32;
                    current_blend = Some(blend);
                }
            } else {
                current_blend = Some(blend);
                batch_index_start = out.indices.len() as u32;
            }

            let region_world = bone.world.mul(&Mat2x3::from_trs(&region.local));
            let rgba = [
                slot.color[0] * region.color[0],
                slot.color[1] * region.color[1],
                slot.color[2] * region.color[2],
                slot.color[3] * region.color[3],
            ];
            push_region_quad(
                &mut out.vertices,
                &mut out.indices,
                &region_world,
                region.width * 0.5,
                region.height * 0.5,
                &region.uvs,
                rgba,
            );
        }

        if let Some(last_blend) = current_blend {
            let count = out.indices.len() as u32 - batch_index_start;
            if count > 0 {
                out.batches.extend_from_slice(&[last_blend, batch_index_start, count]);
            }
        }

        // Overlay de huesos en espacio mundial Y-Up
        for (i, (bone, data)) in self.bones.iter().zip(self.data.bones.iter()).enumerate() {
            let wx = bone.world.tx;
            let wy = bone.world.ty;
            let (tip_x, tip_y) = bone.world.transform_point(data.length, 0.0);
            let mut flags = 0u32;
            if selected_bone == Some(i) {
                flags |= 1;
            }
            if hovered_bone == Some(i) {
                flags |= 2;
            }
            out.bones_overlay.extend_from_slice(&[
                wx,
                wy,
                tip_x,
                tip_y,
                data.color[0],
                data.color[1],
                data.color[2],
                data.color[3],
                data.length,
                flags as f32,
            ]);
        }
    }

    /// Selecciona el hueso más cercano a `(world_x, world_y)` dentro de `tolerance` (en unidades mundo).
    pub fn pick_bone(&self, world_x: f32, world_y: f32, tolerance: f32) -> Option<usize> {
        let mut best: Option<(usize, f32)> = None;
        for (i, (bone, data)) in self.bones.iter().zip(self.data.bones.iter()).enumerate() {
            let wx = bone.world.tx;
            let wy = bone.world.ty;
            let (tip_x, tip_y) = bone.world.transform_point(data.length, 0.0);
            let dist = distance_point_to_segment(world_x, world_y, wx, wy, tip_x, tip_y);
            if dist <= tolerance {
                if best.is_none_or(|(_, best_dist)| dist <= best_dist) {
                    best = Some((i, dist));
                }
            }
        }
        best.map(|(idx, _)| idx)
    }
}

pub fn push_region_quad(
    vertices: &mut Vec<f32>,
    indices: &mut Vec<u16>,
    world: &Mat2x3,
    half_w: f32,
    half_h: f32,
    uvs: &[f32; 8],
    rgba: [f32; 4],
) {
    let base_index = (vertices.len() / FLOATS_PER_VERTEX) as u16;
    let corners = [
        (-half_w, -half_h, uvs[0], uvs[1]),
        (half_w, -half_h, uvs[2], uvs[3]),
        (half_w, half_h, uvs[4], uvs[5]),
        (-half_w, half_h, uvs[6], uvs[7]),
    ];

    for (lx, ly, u, v) in corners {
        let (wx, wy) = world.transform_point(lx, ly);
        vertices.extend_from_slice(&[wx, wy, u, v, rgba[0], rgba[1], rgba[2], rgba[3]]);
    }

    indices.extend_from_slice(&[
        base_index,
        base_index + 1,
        base_index + 2,
        base_index,
        base_index + 2,
        base_index + 3,
    ]);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn batching_splits_only_when_blend_mode_changes() {
        let mut regions = BTreeMap::new();
        regions.insert("r1".into(), RegionAttachment::new("r1", "r1.png", 20.0, 20.0, [1.0; 4]));
        regions.insert("r2".into(), RegionAttachment::new("r2", "r2.png", 20.0, 20.0, [1.0; 4]));
        regions.insert("r3".into(), RegionAttachment::new("r3", "r3.png", 20.0, 20.0, [1.0; 4]));

        let data = SkeletonData {
            name: "test".into(),
            bones: vec![BoneData {
                name: "root".into(),
                parent: None,
                length: 0.0,
                setup: Transform2D::default(),
                inherit: InheritMode::Normal,
                color: [1.0; 4],
            }],
            slots: vec![
                SlotData {
                    name: "s1".into(),
                    bone_index: 0,
                    color: [1.0; 4],
                    blend_mode: BlendMode::Normal,
                    attachment: Some("r1".into()),
                },
                SlotData {
                    name: "s2".into(),
                    bone_index: 0,
                    color: [1.0; 4],
                    blend_mode: BlendMode::Normal,
                    attachment: Some("r2".into()),
                },
                SlotData {
                    name: "s3".into(),
                    bone_index: 0,
                    color: [1.0; 4],
                    blend_mode: BlendMode::Additive,
                    attachment: Some("r3".into()),
                },
            ],
            regions,
        };

        let skel = Skeleton::new(data);
        let mut buffers = RenderBuffers::default();
        skel.build_render_buffers(&mut buffers, Some(0), None);

        // s1 + s2 (Normal) => 1 batch of 12 indices; s3 (Additive) => 1 batch of 6 indices
        assert_eq!(buffers.batch_count(), 2);
        assert_eq!(&buffers.batches, &[0, 0, 12, 1, 12, 6]);
        assert_eq!(buffers.bones_overlay.len(), FLOATS_PER_BONE_OVERLAY);
    }

    #[test]
    fn pick_bone_finds_closest_segment() {
        let data = SkeletonData {
            name: "pick".into(),
            bones: vec![
                BoneData {
                    name: "root".into(),
                    parent: None,
                    length: 0.0,
                    setup: Transform2D::default(),
                    inherit: InheritMode::Normal,
                    color: [1.0; 4],
                },
                BoneData {
                    name: "arm".into(),
                    parent: Some(0),
                    length: 100.0,
                    setup: Transform2D {
                        x: 0.0,
                        y: 50.0,
                        rotation: 0.0,
                        ..Default::default()
                    },
                    inherit: InheritMode::Normal,
                    color: [1.0; 4],
                },
            ],
            slots: vec![],
            regions: BTreeMap::new(),
        };
        let skel = Skeleton::new(data);
        assert_eq!(skel.pick_bone(50.0, 52.0, 10.0), Some(1));
        assert_eq!(skel.pick_bone(300.0, 300.0, 10.0), None);
    }
}
