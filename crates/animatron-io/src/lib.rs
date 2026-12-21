use serde::{Deserialize, Serialize};
use thiserror::Error;

pub const PROJECT_SCHEMA_VERSION: &str = "0.1.0";

#[derive(Debug, Error)]
pub enum IoError {
    #[error("error de serialización JSON: {0}")]
    Json(#[from] serde_json::Error),
    #[error("error de entrada/salida: {0}")]
    Fs(#[from] std::io::Error),
}

/// Manifiesto raíz determinista (`project.animproj`) amigable con Git.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectManifest {
    pub schema_version: String,
    pub name: String,
    pub fps: u16,
    pub images_dir: String,
}

impl ProjectManifest {
    pub fn new(name: impl Into<String>) -> Self {
        Self {
            schema_version: PROJECT_SCHEMA_VERSION.to_string(),
            name: name.into(),
            fps: 60,
            images_dir: "images".to_string(),
        }
    }

    pub fn to_canonical_json(&self) -> Result<String, IoError> {
        Ok(serde_json::to_string_pretty(self)?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn manifest_round_trip_is_deterministic() {
        let m = ProjectManifest::new("Hero");
        let a = m.to_canonical_json().unwrap();
        let parsed: ProjectManifest = serde_json::from_str(&a).unwrap();
        let b = parsed.to_canonical_json().unwrap();
        assert_eq!(a, b);
    }
}
