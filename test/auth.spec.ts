import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { AuthService } from '../dist/auth/auth.service.js';
import { AuthGuard } from '../dist/auth/auth.guard.js';
import { createValidationPipe } from '../dist/common/validation.pipe.js';
import { RegistroDto } from '../dist/auth/dto/registro.dto.js';

const jwt = new JwtService({
  secret: 'test-secret',
  signOptions: { expiresIn: '1h' },
});

describe('Autenticación', () => {
  it('guarda un hash bcrypt y devuelve un token con identidad y rol', async () => {
    let usuario;
    const usuarios = {
      create: vi.fn(async (datos) => {
        usuario = { id: 1, rol: 'usuario', ...datos };
        const { password: _password, ...publico } = usuario;
        return publico;
      }),
      findByEmailConPassword: vi.fn(async () => usuario),
    };
    const service = new AuthService(usuarios, jwt);
    const datos = {
      nombre: 'Ana',
      email: 'ana@example.com',
      password: 'password123',
    };
    const registrado = await service.registro(datos);
    expect(registrado).not.toHaveProperty('password');
    expect(usuario.password).not.toBe(datos.password);
    expect(await bcrypt.compare(datos.password, usuario.password)).toBe(true);
    const { access_token } = await service.login(datos);
    expect(await jwt.verifyAsync(access_token)).toMatchObject({
      sub: 1,
      email: datos.email,
      rol: 'usuario',
    });
    await expect(
      service.login({ ...datos, password: 'incorrecta' }),
    ).rejects.toMatchObject({
      message: 'Credenciales incorrectas',
      status: 401,
    });
    usuario = null;
    await expect(service.login(datos)).rejects.toMatchObject({
      message: 'Credenciales incorrectas',
      status: 401,
    });
  });

  it.each([
    { nombre: 'Ana', email: 'invalido', password: 'password123' },
    { nombre: 'Ana', email: 'ana@example.com', password: 'corta' },
    {
      nombre: 'Ana',
      email: 'ana@example.com',
      password: 'password123',
      rol: 'admin',
    },
  ])(
    'rechaza registros inválidos o campos de privilegios: %j',
    async (body) => {
      await expect(
        createValidationPipe().transform(body, {
          type: 'body',
          metatype: RegistroDto,
        }),
      ).rejects.toMatchObject({ status: 400 });
    },
  );

  it('permite rutas públicas y exige un token firmado vigente en las protegidas', async () => {
    const reflector = new Reflector();
    const metadata = vi
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue(true);
    const guard = new AuthGuard(jwt, reflector);
    const request = { headers: {} };
    const context = {
      getHandler: () => function handler() {},
      getClass: () => class Controller {},
      switchToHttp: () => ({ getRequest: () => request }),
    };
    expect(await guard.canActivate(context)).toBe(true);
    metadata.mockReturnValue(false);
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 401,
    });
    for (const token of [
      'invalido',
      await jwt.signAsync({ sub: 1 }, { expiresIn: -1 }),
    ]) {
      request.headers.authorization = `Bearer ${token}`;
      await expect(guard.canActivate(context)).rejects.toMatchObject({
        message: 'Token inválido o expirado',
        status: 401,
      });
    }
    request.headers.authorization = `Bearer ${await jwt.signAsync({ sub: 1 })}`;
    expect(await guard.canActivate(context)).toBe(true);
    expect(request.usuario).toMatchObject({ sub: 1 });
  });
});
