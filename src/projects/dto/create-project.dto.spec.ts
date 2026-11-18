import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateProjectDto } from './create-project.dto';

const validate = (body: Record<string, unknown>) => {
  const dto = plainToInstance(CreateProjectDto, body);
  return { dto, errors: validateSync(dto) };
};

const fieldsWithErrors = (body: Record<string, unknown>) =>
  validate(body).errors.map((error) => error.property);

describe('CreateProjectDto', () => {
  describe('PR-02 / CA-02: título obligatorio de 5 a 200 caracteres', () => {
    it.each([
      ['vacío', ''],
      ['solo espacios', '     '],
      ['de 2 caracteres', 'ab'],
      ['de 4 caracteres', 'abcd'],
      ['de 201 caracteres', 'a'.repeat(201)],
    ])('rechaza un título %s', (_case, projectName) => {
      expect(fieldsWithErrors({ projectName })).toContain('projectName');
    });

    it('rechaza cuando no viene el título', () => {
      expect(fieldsWithErrors({})).toContain('projectName');
    });

    it.each([
      ['de 5 caracteres', 'abcde'],
      ['de 200 caracteres', 'a'.repeat(200)],
    ])('acepta un título %s', (_case, projectName) => {
      expect(fieldsWithErrors({ projectName })).toEqual([]);
    });

    it('quita los espacios de los lados antes de validar', () => {
      const { dto, errors } = validate({ projectName: '  Mi manuscrito  ' });
      expect(errors).toEqual([]);
      expect(dto.projectName).toBe('Mi manuscrito');
    });

    it('el mensaje de error indica el rango permitido', () => {
      const [error] = validate({ projectName: 'ab' }).errors;
      expect(Object.values(error.constraints ?? {})).toContain(
        'El título debe tener entre 5 y 200 caracteres.',
      );
    });
  });

  describe('descripción opcional (<<extend>> Agregar descripción)', () => {
    it('acepta el formulario sin descripción', () => {
      expect(fieldsWithErrors({ projectName: 'Proyecto válido' })).toEqual([]);
    });

    it('una descripción vacía se toma como no enviada', () => {
      const { dto, errors } = validate({
        projectName: 'Proyecto válido',
        projectDescription: '   ',
      });
      expect(errors).toEqual([]);
      expect(dto.projectDescription).toBeUndefined();
    });
  });
});
