#[derive(Clone, Copy, PartialEq)]
pub(crate) enum Permission {
    ReadReports,
}

impl Permission {
    pub(crate) fn claim(self) -> &'static str {
        match self {
            Self::ReadReports => "reports:read",
        }
    }
}

// Trusted local role templates compose named permission groups. Providers
// that supply effective permissions perform this expansion in their own roles.
const REPORT_VIEWING: &[Permission] = &[Permission::ReadReports];

pub(super) fn role_grants(role: &str, action: Permission) -> bool {
    let groups: &[&[Permission]] = match role {
        "report-reader" => &[REPORT_VIEWING],
        _ => &[],
    };
    groups.iter().any(|group| group.contains(&action))
}
