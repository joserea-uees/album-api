import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RegistroDto } from './dto/registro.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { Public } from './decorators.js';
import { AuthGuard } from './auth.guard.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import {
  UsuarioActual,
  type UsuarioAutenticado,
} from './usuario-actual.decorator.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usuariosService: UsuariosService,
  ) {}

  @Public()
  @Post('registro')
  registro(@Body() datos: RegistroDto) {
    return this.authService.registro(datos);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() datos: LoginDto) {
    return this.authService.login(datos);
  }

  @ApiBearerAuth()
  @Get('perfil')
  @UseGuards(AuthGuard)
  perfil(@UsuarioActual() usuario: UsuarioAutenticado) {
    return this.usuariosService.findById(usuario.sub);
  }
}
