import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { RolesGuard } from '../dist/auth/roles.guard.js';
import { ROLES } from '../dist/auth/decorators.js';
import { Role } from '../dist/fotos/entities/usuario.entity.js';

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
      setup(undefined, [Role.ADMIN, Role.USER], { rol: Role.USER })(),
    ).toBe(true);
  });

  it.each([undefined, {}, { rol: Role.USER }])(
    'devuelve 403 sin el rol requerido: %j',
    (usuario) => {
      try {
        setup(undefined, [Role.ADMIN], usuario)();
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
    expect(setup([Role.ADMIN], undefined, { rol: Role.ADMIN })()).toBe(true);
    expect(setup([Role.ADMIN], [Role.USER], { rol: Role.USER })()).toBe(true);
    expect(setup([Role.ADMIN], [Role.USER], { rol: Role.ADMIN })).toThrow();
  });
});
