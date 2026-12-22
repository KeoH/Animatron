use std::collections::BTreeMap;
use animatron_core::{
    BlendMode, BoneData, FLOATS_PER_BONE_OVERLAY, FLOATS_PER_VERTEX, InheritMode,
    RegionAttachment, RenderBuffers, Skeleton, SkeletonData, SlotData, Transform2D,
};
use serde::Serialize;
use wasm_bindgen::prelude::*;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BoneProjection {
    pub index: usize,
    pub name: String,
    pub parent: Option<usize>,
    pub depth: usize,
    pub length: f32,
    pub inherit: InheritMode,
    pub color: [f32; 4],
    pub x: f32,
    pub y: f32,
    pub rotation: f32,
    pub scale_x: f32,
    pub scale_y: f32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SlotProjection {
    pub index: usize,
    pub name: String,
    pub bone_name: String,
    pub blend_mode: BlendMode,
    pub attachment: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EditorProjection {
    pub mode: &'static str,
    pub selected_bone: Option<usize>,
    pub hovered_bone: Option<usize>,
    pub bones: Vec<BoneProjection>,
    pub draw_order: Vec<SlotProjection>,
    pub vertex_count: usize,
    pub triangle_count: usize,
    pub draw_calls: usize,
    pub floats_per_vertex: usize,
    pub floats_per_bone_overlay: usize,
}

/// Sesión autoritativa del editor en Rust (compilada a WASM para acceso Zero-Copy desde WebGL2).
#[wasm_bindgen]
pub struct EditorSession {
    skeleton: Skeleton,
    buffers: RenderBuffers,
    selected_bone: Option<usize>,
    hovered_bone: Option<usize>,
}

#[wasm_bindgen]
impl EditorSession {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        let skeleton = Skeleton::new(build_demo_humanoid());
        let mut session = Self {
            skeleton,
            buffers: RenderBuffers::default(),
            selected_bone: Some(2), // torso seleccionado por defecto
            hovered_bone: None,
        };
        session.rebuild_buffers();
        session
    }

    pub fn select_bone(&mut self, index: i32) {
        self.selected_bone = if index >= 0 && (index as usize) < self.skeleton.bones.len() {
            Some(index as usize)
        } else {
            None
        };
        self.rebuild_buffers();
    }

    pub fn hover_bone(&mut self, index: i32) {
        let next = if index >= 0 && (index as usize) < self.skeleton.bones.len() {
            Some(index as usize)
        } else {
            None
        };
        if self.hovered_bone != next {
            self.hovered_bone = next;
            self.rebuild_buffers();
        }
    }

    /// Devuelve el índice del hueso más cercano al punto `(world_x, world_y)` o `-1`.
    pub fn pick_bone(&self, world_x: f32, world_y: f32, tolerance: f32) -> i32 {
        self.skeleton
            .pick_bone(world_x, world_y, tolerance)
            .map(|i| i as i32)
            .unwrap_or(-1)
    }

    pub fn set_bone_transform(
        &mut self,
        index: usize,
        x: f32,
        y: f32,
        rotation: f32,
        scale_x: f32,
        scale_y: f32,
    ) {
        if let Some(bone) = self.skeleton.bones.get_mut(index) {
            bone.local.x = x;
            bone.local.y = y;
            bone.local.rotation = rotation;
            bone.local.scale_x = scale_x;
            bone.local.scale_y = scale_y;
            self.skeleton.update_world_transforms();
            self.rebuild_buffers();
        }
    }

    pub fn set_bone_inherit(&mut self, index: usize, inherit_mode: u8) {
        if let Some(bone_data) = self.skeleton.data.bones.get_mut(index) {
            bone_data.inherit = InheritMode::from_u8(inherit_mode);
            self.skeleton.update_world_transforms();
            self.rebuild_buffers();
        }
    }

    pub fn reset_pose(&mut self) {
        self.skeleton.set_to_setup_pose();
        self.rebuild_buffers();
    }

    pub fn load_empty_project(&mut self, name: &str) {
        self.skeleton = Skeleton::new(build_empty_skeleton(name));
        self.selected_bone = Some(0);
        self.hovered_bone = None;
        self.rebuild_buffers();
    }

    pub fn load_starter_rig(&mut self, name: &str) {
        self.skeleton = Skeleton::new(build_starter_rig(name));
        self.selected_bone = Some(0);
        self.hovered_bone = None;
        self.rebuild_buffers();
    }

    pub fn load_demo_project(&mut self) {
        self.skeleton = Skeleton::new(build_demo_humanoid());
        self.selected_bone = Some(2);
        self.hovered_bone = None;
        self.rebuild_buffers();
    }

    pub fn export_skeleton_json(&self) -> String {
        let mut snapshot = self.skeleton.data.clone();
        for (data, bone) in snapshot.bones.iter_mut().zip(self.skeleton.bones.iter()) {
            data.setup = bone.local;
        }
        serde_json::to_string(&snapshot).unwrap_or_else(|_| "{}".to_string())
    }

    pub fn load_skeleton_json(&mut self, json: &str) -> Result<(), JsValue> {
        let data = parse_and_validate_skeleton(json).map_err(|err| JsValue::from_str(&err))?;
        let has_bones = !data.bones.is_empty();
        self.skeleton = Skeleton::new(data);
        self.selected_bone = if has_bones { Some(0) } else { None };
        self.hovered_bone = None;
        self.rebuild_buffers();
        Ok(())
    }

    /// Demostración procedural suave (respiración en torso + balanceo de brazos) para validar
    /// en tiempo real los 5 modos de herencia (ej. `head` en `NoScale` vs `Normal`).
    pub fn step_idle_demo(&mut self, time_sec: f32) {
        let breath = (time_sec * 2.4).sin();
        let sway = (time_sec * 1.2).cos();

        // Pelvis bobbing
        if let Some(b) = self.skeleton.bones.get_mut(1) {
            b.local.y = self.skeleton.data.bones[1].setup.y + breath * 3.5;
        }
        // Torso squash & stretch (respiración no uniforme)
        if let Some(b) = self.skeleton.bones.get_mut(2) {
            b.local.rotation = self.skeleton.data.bones[2].setup.rotation + sway * 3.0;
            b.local.scale_x = 1.0 + breath * 0.08;
            b.local.scale_y = 1.0 - breath * 0.06;
        }
        // Cabeza ligero cabeceo
        if let Some(b) = self.skeleton.bones.get_mut(3) {
            b.local.rotation = self.skeleton.data.bones[3].setup.rotation - sway * 4.0;
        }
        // Brazos
        if let Some(b) = self.skeleton.bones.get_mut(4) {
            b.local.rotation = self.skeleton.data.bones[4].setup.rotation + breath * 7.0;
        }
        if let Some(b) = self.skeleton.bones.get_mut(6) {
            b.local.rotation = self.skeleton.data.bones[6].setup.rotation - breath * 8.0;
        }
        if let Some(b) = self.skeleton.bones.get_mut(7) {
            b.local.rotation = self.skeleton.data.bones[7].setup.rotation + sway * 10.0;
        }

        self.skeleton.update_world_transforms();
        self.rebuild_buffers();
    }

    pub fn vertices_ptr(&self) -> *const f32 {
        self.buffers.vertices.as_ptr()
    }

    pub fn vertices_len(&self) -> usize {
        self.buffers.vertices.len()
    }

    pub fn indices_ptr(&self) -> *const u16 {
        self.buffers.indices.as_ptr()
    }

    pub fn indices_len(&self) -> usize {
        self.buffers.indices.len()
    }

    pub fn batches_ptr(&self) -> *const u32 {
        self.buffers.batches.as_ptr()
    }

    pub fn batches_len(&self) -> usize {
        self.buffers.batches.len()
    }

    pub fn bones_overlay_ptr(&self) -> *const f32 {
        self.buffers.bones_overlay.as_ptr()
    }

    pub fn bones_overlay_len(&self) -> usize {
        self.buffers.bones_overlay.len()
    }

    /// Proyección ligera de estado para sincronizar Angular Signals.
    pub fn projection_json(&self) -> String {
        let mut depths = vec![0usize; self.skeleton.bones.len()];
        for (i, bd) in self.skeleton.data.bones.iter().enumerate() {
            depths[i] = bd.parent.map(|p| depths[p] + 1).unwrap_or(0);
        }

        let bones = self
            .skeleton
            .bones
            .iter()
            .zip(self.skeleton.data.bones.iter())
            .enumerate()
            .map(|(i, (b, d))| BoneProjection {
                index: i,
                name: d.name.clone(),
                parent: d.parent,
                depth: depths[i],
                length: d.length,
                inherit: d.inherit,
                color: d.color,
                x: b.local.x,
                y: b.local.y,
                rotation: b.local.rotation,
                scale_x: b.local.scale_x,
                scale_y: b.local.scale_y,
            })
            .collect();

        let draw_order = self
            .skeleton
            .draw_order
            .iter()
            .filter_map(|&slot_idx| {
                let sd = self.skeleton.data.slots.get(slot_idx)?;
                let s = self.skeleton.slots.get(slot_idx)?;
                let bone_name = self
                    .skeleton
                    .data
                    .bones
                    .get(sd.bone_index)
                    .map(|b| b.name.clone())
                    .unwrap_or_default();
                Some(SlotProjection {
                    index: slot_idx,
                    name: sd.name.clone(),
                    bone_name,
                    blend_mode: sd.blend_mode,
                    attachment: s.attachment.clone(),
                })
            })
            .collect();

        let proj = EditorProjection {
            mode: "setup",
            selected_bone: self.selected_bone,
            hovered_bone: self.hovered_bone,
            bones,
            draw_order,
            vertex_count: self.buffers.vertices.len() / FLOATS_PER_VERTEX,
            triangle_count: self.buffers.indices.len() / 3,
            draw_calls: self.buffers.batch_count(),
            floats_per_vertex: FLOATS_PER_VERTEX,
            floats_per_bone_overlay: FLOATS_PER_BONE_OVERLAY,
        };
        serde_json::to_string(&proj).unwrap_or_else(|_| "{}".to_string())
    }

    fn rebuild_buffers(&mut self) {
        self.skeleton
            .build_render_buffers(&mut self.buffers, self.selected_bone, self.hovered_bone);
    }
}

impl Default for EditorSession {
    fn default() -> Self {
        Self::new()
    }
}

fn parse_and_validate_skeleton(json: &str) -> Result<SkeletonData, String> {
    let data: SkeletonData =
        serde_json::from_str(json).map_err(|err| format!("Skeleton JSON inválido: {err}"))?;

    let bone_count = data.bones.len();
    for (i, bone) in data.bones.iter().enumerate() {
        if let Some(parent) = bone.parent {
            if parent >= i {
                return Err(format!(
                    "Hueso '{}' (índice {}) tiene un parent inválido ({}). Debe ser menor que su índice.",
                    bone.name, i, parent
                ));
            }
        }
    }

    for slot in &data.slots {
        if slot.bone_index >= bone_count {
            return Err(format!(
                "Slot '{}' referencia un bone_index fuera de rango ({}).",
                slot.name, slot.bone_index
            ));
        }
    }

    Ok(data)
}

fn build_empty_skeleton(name: &str) -> SkeletonData {
    let col_core = [0.96, 0.75, 0.25, 1.0];
    SkeletonData {
        name: if name.trim().is_empty() {
            "Sin título".into()
        } else {
            name.trim().into()
        },
        bones: vec![BoneData {
            name: "root".into(),
            parent: None,
            length: 0.0,
            setup: Transform2D::default(),
            inherit: InheritMode::Normal,
            color: col_core,
        }],
        slots: Vec::new(),
        regions: BTreeMap::new(),
    }
}

fn build_starter_rig(name: &str) -> SkeletonData {
    let col_core = [0.96, 0.75, 0.25, 1.0];
    SkeletonData {
        name: if name.trim().is_empty() {
            "Sin título".into()
        } else {
            name.trim().into()
        },
        bones: vec![
            BoneData {
                name: "root".into(),
                parent: None,
                length: 0.0,
                setup: Transform2D::default(),
                inherit: InheritMode::Normal,
                color: col_core,
            },
            BoneData {
                name: "pelvis".into(),
                parent: Some(0),
                length: 24.0,
                setup: Transform2D {
                    y: 96.0,
                    rotation: 90.0,
                    ..Default::default()
                },
                inherit: InheritMode::Normal,
                color: col_core,
            },
            BoneData {
                name: "torso".into(),
                parent: Some(1),
                length: 72.0,
                setup: Transform2D {
                    x: 24.0,
                    ..Default::default()
                },
                inherit: InheritMode::Normal,
                color: col_core,
            },
            BoneData {
                name: "head".into(),
                parent: Some(2),
                length: 44.0,
                setup: Transform2D {
                    x: 74.0,
                    ..Default::default()
                },
                inherit: InheritMode::NoScale,
                color: col_core,
            },
        ],
        slots: Vec::new(),
        regions: BTreeMap::new(),
    }
}

/// Construye un rig humanoide articulado de 12 huesos en espacio Y-Up (pies apoyados en Y = 0).
fn build_demo_humanoid() -> SkeletonData {
    let col_core = [0.96, 0.75, 0.25, 1.0]; // Ámbar (eje central)
    let col_left = [0.22, 0.74, 0.97, 1.0]; // Cian (lado izquierdo)
    let col_right = [0.96, 0.45, 0.71, 1.0]; // Rosa (lado derecho)

    let bones = vec![
        // 0: root (suelo)
        BoneData {
            name: "root".into(),
            parent: None,
            length: 0.0,
            setup: Transform2D::default(),
            inherit: InheritMode::Normal,
            color: col_core,
        },
        // 1: pelvis
        BoneData {
            name: "pelvis".into(),
            parent: Some(0),
            length: 24.0,
            setup: Transform2D { y: 112.0, rotation: 90.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_core,
        },
        // 2: torso
        BoneData {
            name: "torso".into(),
            parent: Some(1),
            length: 76.0,
            setup: Transform2D { x: 24.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_core,
        },
        // 3: head (NoScale por defecto: demuestra respiración sin deformar la cabeza)
        BoneData {
            name: "head".into(),
            parent: Some(2),
            length: 48.0,
            setup: Transform2D { x: 78.0, ..Default::default() },
            inherit: InheritMode::NoScale,
            color: col_core,
        },
        // 4: arm_upper_L
        BoneData {
            name: "arm_upper_L".into(),
            parent: Some(2),
            length: 52.0,
            setup: Transform2D { x: 64.0, y: 28.0, rotation: 145.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_left,
        },
        // 5: arm_lower_L
        BoneData {
            name: "arm_lower_L".into(),
            parent: Some(4),
            length: 46.0,
            setup: Transform2D { x: 52.0, rotation: -32.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_left,
        },
        // 6: arm_upper_R
        BoneData {
            name: "arm_upper_R".into(),
            parent: Some(2),
            length: 52.0,
            setup: Transform2D { x: 64.0, y: -28.0, rotation: -135.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_right,
        },
        // 7: arm_lower_R
        BoneData {
            name: "arm_lower_R".into(),
            parent: Some(6),
            length: 46.0,
            setup: Transform2D { x: 52.0, rotation: 48.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_right,
        },
        // 8: leg_upper_L
        BoneData {
            name: "leg_upper_L".into(),
            parent: Some(1),
            length: 56.0,
            setup: Transform2D { x: -4.0, y: 15.0, rotation: 170.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_left,
        },
        // 9: leg_lower_L
        BoneData {
            name: "leg_lower_L".into(),
            parent: Some(8),
            length: 54.0,
            setup: Transform2D { x: 56.0, rotation: 10.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_left,
        },
        // 10: leg_upper_R
        BoneData {
            name: "leg_upper_R".into(),
            parent: Some(1),
            length: 56.0,
            setup: Transform2D { x: -4.0, y: -15.0, rotation: -170.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_right,
        },
        // 11: leg_lower_R
        BoneData {
            name: "leg_lower_R".into(),
            parent: Some(10),
            length: 54.0,
            setup: Transform2D { x: 56.0, rotation: -10.0, ..Default::default() },
            inherit: InheritMode::Normal,
            color: col_right,
        },
    ];

    let mut regions = BTreeMap::new();
    let mut add_region = |name: &str, x: f32, y: f32, w: f32, h: f32, rgba: [f32; 4]| {
        let mut r = RegionAttachment::new(name, format!("{name}.png"), w, h, rgba);
        r.local.x = x;
        r.local.y = y;
        regions.insert(name.to_string(), r);
    };

    add_region("leg_upper_L", 28.0, 0.0, 58.0, 22.0, [0.20, 0.25, 0.42, 1.0]);
    add_region("leg_lower_L", 27.0, 0.0, 56.0, 18.0, [0.16, 0.20, 0.35, 1.0]);
    add_region("arm_upper_L", 26.0, 0.0, 54.0, 18.0, [0.22, 0.30, 0.52, 1.0]);
    add_region("arm_lower_L", 23.0, 0.0, 48.0, 15.0, [0.27, 0.36, 0.62, 1.0]);
    add_region("pelvis_armor", 10.0, 0.0, 30.0, 48.0, [0.28, 0.31, 0.46, 1.0]);
    add_region("torso_chest", 38.0, 0.0, 80.0, 56.0, [0.39, 0.40, 0.95, 1.0]);
    add_region("head_helm", 26.0, 0.0, 52.0, 48.0, [0.85, 0.88, 0.96, 1.0]);
    add_region("leg_upper_R", 28.0, 0.0, 58.0, 22.0, [0.25, 0.31, 0.52, 1.0]);
    add_region("leg_lower_R", 27.0, 0.0, 56.0, 18.0, [0.20, 0.25, 0.44, 1.0]);
    add_region("arm_upper_R", 26.0, 0.0, 54.0, 18.0, [0.32, 0.42, 0.72, 1.0]);
    add_region("arm_lower_R", 23.0, 0.0, 48.0, 15.0, [0.40, 0.50, 0.82, 1.0]);
    add_region("sword_blade", 76.0, 0.0, 96.0, 12.0, [0.80, 0.92, 1.0, 1.0]);
    add_region("sword_glow", 76.0, 0.0, 108.0, 26.0, [0.13, 0.83, 0.93, 0.45]);

    // Draw order explícito (de atrás hacia delante)
    let slots = vec![
        SlotData { name: "arm_upper_L".into(), bone_index: 4, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("arm_upper_L".into()) },
        SlotData { name: "arm_lower_L".into(), bone_index: 5, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("arm_lower_L".into()) },
        SlotData { name: "leg_upper_L".into(), bone_index: 8, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("leg_upper_L".into()) },
        SlotData { name: "leg_lower_L".into(), bone_index: 9, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("leg_lower_L".into()) },
        SlotData { name: "pelvis".into(), bone_index: 1, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("pelvis_armor".into()) },
        SlotData { name: "torso".into(), bone_index: 2, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("torso_chest".into()) },
        SlotData { name: "head".into(), bone_index: 3, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("head_helm".into()) },
        SlotData { name: "leg_upper_R".into(), bone_index: 10, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("leg_upper_R".into()) },
        SlotData { name: "leg_lower_R".into(), bone_index: 11, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("leg_lower_R".into()) },
        SlotData { name: "arm_upper_R".into(), bone_index: 6, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("arm_upper_R".into()) },
        SlotData { name: "arm_lower_R".into(), bone_index: 7, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("arm_lower_R".into()) },
        SlotData { name: "sword_blade".into(), bone_index: 7, color: [1.0; 4], blend_mode: BlendMode::Normal, attachment: Some("sword_blade".into()) },
        SlotData { name: "sword_glow".into(), bone_index: 7, color: [1.0; 4], blend_mode: BlendMode::Additive, attachment: Some("sword_glow".into()) },
    ];

    SkeletonData {
        name: "DemoHero".into(),
        bones,
        slots,
        regions,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn demo_humanoid_builds_expected_batches_and_overlay() {
        let mut s = EditorSession::new();
        // 13 slots -> 12 Normal + 1 Additive => 2 draw calls
        assert_eq!(s.batches_len(), 6);
        assert_eq!(s.bones_overlay_len(), 12 * FLOATS_PER_BONE_OVERLAY);
        s.step_idle_demo(1.0);
        assert!(s.projection_json().contains("\"drawCalls\":2"));
    }

    #[test]
    fn loads_empty_starter_and_demo_projects() {
        let mut s = EditorSession::new();

        s.load_empty_project("Hero");
        assert_eq!(s.skeleton.data.name, "Hero");
        assert_eq!(s.skeleton.bones.len(), 1);
        assert!(s.skeleton.slots.is_empty());
        assert_eq!(s.selected_bone, Some(0));

        s.load_starter_rig("Knight");
        assert_eq!(s.skeleton.data.name, "Knight");
        assert_eq!(s.skeleton.bones.len(), 4);
        assert_eq!(s.skeleton.data.bones[3].inherit, InheritMode::NoScale);
        assert!(s.skeleton.slots.is_empty());
        assert_eq!(s.selected_bone, Some(0));

        s.load_demo_project();
        assert_eq!(s.skeleton.data.name, "DemoHero");
        assert_eq!(s.skeleton.bones.len(), 12);
        assert_eq!(s.selected_bone, Some(2));
    }

    #[test]
    fn export_and_validate_skeleton_json_round_trip() {
        let mut s = EditorSession::new();
        s.load_starter_rig("RoundTrip");
        s.set_bone_transform(2, 30.0, 5.0, 12.5, 1.1, 0.9);

        let exported = s.export_skeleton_json();
        let parsed = parse_and_validate_skeleton(&exported).expect("exported JSON should be valid");
        assert_eq!(parsed.name, "RoundTrip");
        assert_eq!(parsed.bones.len(), 4);
        assert!((parsed.bones[2].setup.x - 30.0).abs() < 1e-4);
        assert!((parsed.bones[2].setup.rotation - 12.5).abs() < 1e-4);

        // Invalid JSON fails
        assert!(parse_and_validate_skeleton("{not json").is_err());

        // Parent >= index fails (topological invariant)
        let bad_parent = r#"{"name":"Bad","bones":[{"name":"root","parent":0,"length":0,"setup":{"x":0,"y":0,"rotation":0,"scaleX":1,"scaleY":1},"inherit":"normal","color":[1,1,1,1]}],"slots":[],"regions":{}}"#;
        assert!(parse_and_validate_skeleton(bad_parent).is_err());

        // Out-of-range slot bone_index fails
        let bad_slot = r#"{"name":"BadSlot","bones":[{"name":"root","parent":null,"length":0,"setup":{"x":0,"y":0,"rotation":0,"scaleX":1,"scaleY":1},"inherit":"normal","color":[1,1,1,1]}],"slots":[{"name":"s","boneIndex":3,"color":[1,1,1,1],"blendMode":"normal","attachment":null}],"regions":{}}"#;
        assert!(parse_and_validate_skeleton(bad_slot).is_err());
    }
}
