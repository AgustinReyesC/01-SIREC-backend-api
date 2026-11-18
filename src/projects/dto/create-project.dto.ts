import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

export const PROJECT_NAME_MIN_LENGTH = 5;
export const PROJECT_NAME_MAX_LENGTH = 200;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Campos de texto del formulario "Crear proyecto" (multipart/form-data). */
export class CreateProjectDto {
  /** CA-02: obligatorio, de 5 a 200 caracteres (sin contar espacios a los lados). */
  @Transform(trim)
  @IsString({ message: 'El título debe ser texto.' })
  @IsNotEmpty({ message: 'El título es obligatorio.' })
  @Length(PROJECT_NAME_MIN_LENGTH, PROJECT_NAME_MAX_LENGTH, {
    message: `El título debe tener entre ${PROJECT_NAME_MIN_LENGTH} y ${PROJECT_NAME_MAX_LENGTH} caracteres.`,
  })
  projectName!: string;

  /** Opcional (caso de uso "Agregar descripción", <<extend>>). */
  @Transform(({ value }) => {
    const trimmed = trim({ value });
    return trimmed === '' ? undefined : trimmed;
  })
  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto.' })
  projectDescription?: string;
}
