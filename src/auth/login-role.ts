/** Roles con los que se puede iniciar sesión (tabla roles). */
export const LOGIN_ROLES = ['author', 'reviewer', 'administrator'] as const;
export type LoginRole = (typeof LOGIN_ROLES)[number];

export const LOGIN_ROLE_LABEL: Record<LoginRole, string> = {
  author: 'autor',
  reviewer: 'revisor',
  administrator: 'administrador',
};
