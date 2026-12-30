export const SERVER_PERMISSIONS = ["console", "start", "stop", "files", "backup"] as const;

export type ServerPermission = (typeof SERVER_PERMISSIONS)[number];
