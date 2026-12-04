import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { RolesGuard } from '../dist/auth/roles.guard.js';
import { ROLES } from '../dist/auth/decorators.js';
import { Rol } from '../dist/usuarios/entities/usuario.entity.js';

function setup(classRoles, handlerRoles, usuario) {
  class Controller {}
  function handler() {}
  if (classRoles !== undefined)
    Reflect.defineMetadata(ROLES, classRoles, Controller);
  if (handlerRoles !== undefined)
    Reflect.defineMetadata(ROLES, handlerRoles, handler);
  const context = {
    getHandler: () => handler,
    getClass: () => Controller,
    switchToHttp: () => ({ getRequest: () => ({ usuario }) }),
  };
  return () => new RolesGuard(new Reflector()).canActivate(context);
}

describe('RolesGuard', () => {
  it('permite rutas sin roles requeridos', () => {
    expect(setup(undefined, undefined, undefined)()).toBe(true);
  });

  it('acepta cualquiera de los roles permitidos', () => {
    expect(
      setup(undefined, [Rol.ADMIN, Rol.USUARIO], { rol: Rol.USUARIO })(),
    ).toBe(true);
  });

  it.each([undefined, {}, { rol: Rol.USUARIO }])(
    'devuelve 403 sin el rol requerido: %j',
    (usuario) => {
      try {
        setup(undefined, [Rol.ADMIN], usuario)();
        expect.fail('Debió rechazar el acceso');
      } catch (error) {
        expect(error).toMatchObject({
          status: 403,
          message: 'No tienes permiso para esta acción',
        });
      }
    },
  );

  it('usa roles del controlador y prioriza los del método', () => {
    expect(setup([Rol.ADMIN], undefined, { rol: Rol.ADMIN })()).toBe(true);
    expect(setup([Rol.ADMIN], [Rol.USUARIO], { rol: Rol.USUARIO })()).toBe(
      true,
    );
    expect(setup([Rol.ADMIN], [Rol.USUARIO], { rol: Rol.ADMIN })).toThrow();
  });
});
