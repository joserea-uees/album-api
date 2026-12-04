import { PartialType } from '@nestjs/swagger';
import { CreateFotoDto } from './create-foto.dto.js';

export class UpdateFotoDto extends PartialType(CreateFotoDto, {
  skipNullProperties: false,
}) {}
