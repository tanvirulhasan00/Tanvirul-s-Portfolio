export const ADMIN_BASE_SEGMENT = "ctrl-5ad0-9x2m";
export const ADMIN_BASE_PATH = `/${ADMIN_BASE_SEGMENT}`;
export const ADMIN_LOGIN_PATH = `${ADMIN_BASE_PATH}/login`;

export function adminPath(subPath = ""): string {
  const clean = subPath.replace(/^\/+/, "");
  return clean ? `${ADMIN_BASE_PATH}/${clean}` : ADMIN_BASE_PATH;
}
