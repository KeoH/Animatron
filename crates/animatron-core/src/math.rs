use serde::{Deserialize, Serialize};

/// Modos de herencia de transformación respecto al hueso padre (convención Y-Up).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum InheritMode {
    #[default]
    Normal,
    OnlyTranslation,
    NoRotationOrReflection,
    NoScale,
    NoScaleOrReflection,
}

impl InheritMode {
    pub fn from_u8(v: u8) -> Self {
        match v {
            1 => Self::OnlyTranslation,
            2 => Self::NoRotationOrReflection,
            3 => Self::NoScale,
            4 => Self::NoScaleOrReflection,
            _ => Self::Normal,
        }
    }

    pub fn as_u8(self) -> u8 {
        match self {
            Self::Normal => 0,
            Self::OnlyTranslation => 1,
            Self::NoRotationOrReflection => 2,
            Self::NoScale => 3,
            Self::NoScaleOrReflection => 4,
        }
    }
}

/// Transformación local TRS + Shear en espacio cartesiano Y-Up (+Y arriba, rotación CCW en grados).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Transform2D {
    pub x: f32,
    pub y: f32,
    pub rotation: f32,
    pub scale_x: f32,
    pub scale_y: f32,
    pub shear_x: f32,
    pub shear_y: f32,
}

impl Default for Transform2D {
    fn default() -> Self {
        Self {
            x: 0.0,
            y: 0.0,
            rotation: 0.0,
            scale_x: 1.0,
            scale_y: 1.0,
            shear_x: 0.0,
            shear_y: 0.0,
        }
    }
}

/// Matriz afín 2x3:
/// | a  b  tx |
/// | c  d  ty |
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Mat2x3 {
    pub a: f32,
    pub b: f32,
    pub c: f32,
    pub d: f32,
    pub tx: f32,
    pub ty: f32,
}

impl Default for Mat2x3 {
    fn default() -> Self {
        Self::IDENTITY
    }
}

impl Mat2x3 {
    pub const IDENTITY: Self = Self {
        a: 1.0,
        b: 0.0,
        c: 0.0,
        d: 1.0,
        tx: 0.0,
        ty: 0.0,
    };

    /// Construye una matriz afín en espacio Y-Up (rotación positiva = antihoraria).
    pub fn from_trs(t: &Transform2D) -> Self {
        let rx = (t.rotation + t.shear_x).to_radians();
        let ry = (t.rotation + 90.0 + t.shear_y).to_radians();
        Self {
            a: rx.cos() * t.scale_x,
            b: ry.cos() * t.scale_y,
            c: rx.sin() * t.scale_x,
            d: ry.sin() * t.scale_y,
            tx: t.x,
            ty: t.y,
        }
    }

    /// Transforma un punto local `(x, y)` al espacio mundial.
    #[inline]
    pub fn transform_point(&self, x: f32, y: f32) -> (f32, f32) {
        (
            self.a * x + self.b * y + self.tx,
            self.c * x + self.d * y + self.ty,
        )
    }

    /// Compone `self * child`.
    pub fn mul(&self, child: &Self) -> Self {
        Self {
            a: self.a * child.a + self.b * child.c,
            b: self.a * child.b + self.b * child.d,
            c: self.c * child.a + self.d * child.c,
            d: self.c * child.b + self.d * child.d,
            tx: self.a * child.tx + self.b * child.ty + self.tx,
            ty: self.c * child.tx + self.d * child.ty + self.ty,
        }
    }

    /// Calcula la matriz mundial de un hueso hijo aplicando el `InheritMode` especificado.
    pub fn compose_with_inherit(parent: Option<&Mat2x3>, local: &Transform2D, inherit: InheritMode) -> Self {
        let local_mat = Self::from_trs(local);
        let Some(p) = parent else {
            return local_mat;
        };

        let tx = p.a * local.x + p.b * local.y + p.tx;
        let ty = p.c * local.x + p.d * local.y + p.ty;

        match inherit {
            InheritMode::Normal => Self {
                a: p.a * local_mat.a + p.b * local_mat.c,
                b: p.a * local_mat.b + p.b * local_mat.d,
                c: p.c * local_mat.a + p.d * local_mat.c,
                d: p.c * local_mat.b + p.d * local_mat.d,
                tx,
                ty,
            },
            InheritMode::OnlyTranslation => Self {
                a: local_mat.a,
                b: local_mat.b,
                c: local_mat.c,
                d: local_mat.d,
                tx,
                ty,
            },
            InheritMode::NoRotationOrReflection => {
                // Hereda escala uniforme/no-uniforme sin rotación ni inversión (determinante positivo).
                let sx = (p.a * p.a + p.c * p.c).sqrt();
                let sy = (p.b * p.b + p.d * p.d).sqrt();
                Self {
                    a: sx * local_mat.a,
                    b: sx * local_mat.b,
                    c: sy * local_mat.c,
                    d: sy * local_mat.d,
                    tx,
                    ty,
                }
            }
            InheritMode::NoScale | InheritMode::NoScaleOrReflection => {
                // Extrae solo la rotación del eje X del padre (normalizando escala a 1.0).
                let cos = p.a;
                let sin = p.c;
                let len = (cos * cos + sin * sin).sqrt();
                let (pa, pc) = if len > 1e-6 {
                    (cos / len, sin / len)
                } else {
                    (1.0, 0.0)
                };

                // Si `NoScale` preserva reflexión cuando det(parent) < 0; `NoScaleOrReflection` siempre +1.
                let det_sign = if inherit == InheritMode::NoScale && (p.a * p.d - p.b * p.c) < 0.0 {
                    -1.0
                } else {
                    1.0
                };
                let pb = -pc * det_sign;
                let pd = pa * det_sign;

                Self {
                    a: pa * local_mat.a + pb * local_mat.c,
                    b: pa * local_mat.b + pb * local_mat.d,
                    c: pc * local_mat.a + pd * local_mat.c,
                    d: pc * local_mat.b + pd * local_mat.d,
                    tx,
                    ty,
                }
            }
        }
    }
}

/// Distancia mínima de un punto `(px, py)` a un segmento `(ax, ay) -> (bx, by)`.
pub fn distance_point_to_segment(px: f32, py: f32, ax: f32, ay: f32, bx: f32, by: f32) -> f32 {
    let abx = bx - ax;
    let aby = by - ay;
    let len_sq = abx * abx + aby * aby;
    if len_sq <= 1e-6 {
        return ((px - ax).powi(2) + (py - ay).powi(2)).sqrt();
    }
    let t = (((px - ax) * abx + (py - ay) * aby) / len_sq).clamp(0.0, 1.0);
    let cx = ax + t * abx;
    let cy = ay + t * aby;
    ((px - cx).powi(2) + (py - cy).powi(2)).sqrt()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn y_up_counter_clockwise_rotation_90_deg() {
        let m = Mat2x3::from_trs(&Transform2D {
            rotation: 90.0,
            ..Default::default()
        });
        let (x, y) = m.transform_point(10.0, 0.0);
        assert!(x.abs() < 1e-5, "expected x ~ 0, got {x}");
        assert!((y - 10.0).abs() < 1e-5, "expected y ~ 10, got {y}");
    }

    #[test]
    fn inherit_only_translation_ignores_parent_rotation_and_scale() {
        let parent = Mat2x3::from_trs(&Transform2D {
            x: 10.0,
            y: 20.0,
            rotation: 90.0,
            scale_x: 2.0,
            scale_y: 3.0,
            ..Default::default()
        });
        let child = Transform2D {
            x: 5.0,
            y: 0.0,
            ..Default::default()
        };
        let world = Mat2x3::compose_with_inherit(Some(&parent), &child, InheritMode::OnlyTranslation);
        // El origen se traslada por el padre: (10, 20) + rot90(2*5, 0) = (10, 30)
        assert!((world.tx - 10.0).abs() < 1e-4);
        assert!((world.ty - 30.0).abs() < 1e-4);
        // Pero la orientación y escala del hijo permanecen identidad
        let (px, py) = world.transform_point(1.0, 0.0);
        assert!((px - 11.0).abs() < 1e-4);
        assert!((py - 30.0).abs() < 1e-4);
    }

    #[test]
    fn inherit_no_scale_preserves_rotation_but_drops_parent_squash() {
        let parent = Mat2x3::from_trs(&Transform2D {
            rotation: 90.0,
            scale_x: 2.5,
            scale_y: 0.5,
            ..Default::default()
        });
        let child = Transform2D::default();
        let world = Mat2x3::compose_with_inherit(Some(&parent), &child, InheritMode::NoScale);
        // Punto (10, 0) en el hijo debe rotar 90° a (0, 10) con longitud exactamente 10 (sin escalarse por 2.5)
        let (x, y) = world.transform_point(10.0, 0.0);
        assert!(x.abs() < 1e-4, "x={x}");
        assert!((y - 10.0).abs() < 1e-4, "y={y}");
    }

    #[test]
    fn inherit_no_scale_vs_no_scale_or_reflection_on_flipped_parent() {
        let flipped_parent = Mat2x3::from_trs(&Transform2D {
            scale_x: -1.0,
            scale_y: 1.0,
            ..Default::default()
        });
        let child = Transform2D::default();

        let with_refl = Mat2x3::compose_with_inherit(Some(&flipped_parent), &child, InheritMode::NoScale);
        let det_with = with_refl.a * with_refl.d - with_refl.b * with_refl.c;
        assert!(det_with < 0.0, "NoScale debe conservar reflexión negativa");

        let without_refl =
            Mat2x3::compose_with_inherit(Some(&flipped_parent), &child, InheritMode::NoScaleOrReflection);
        let det_without = without_refl.a * without_refl.d - without_refl.b * without_refl.c;
        assert!(det_without > 0.0, "NoScaleOrReflection debe mantener determinante positivo");
    }

    #[test]
    fn inherit_no_rotation_or_reflection_keeps_scale_only() {
        let parent = Mat2x3::from_trs(&Transform2D {
            rotation: 45.0,
            scale_x: 2.0,
            scale_y: 3.0,
            ..Default::default()
        });
        let child = Transform2D::default();
        let world =
            Mat2x3::compose_with_inherit(Some(&parent), &child, InheritMode::NoRotationOrReflection);
        let (x, y) = world.transform_point(1.0, 1.0);
        assert!((x - 2.0).abs() < 1e-4);
        assert!((y - 3.0).abs() < 1e-4);
    }
}
