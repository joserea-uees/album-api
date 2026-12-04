import { SetMetadata } from '@nestjs/common';
import { Rol } from '../usuarios/entities/usuario.entity.js';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES = 'roles';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES, roles);
