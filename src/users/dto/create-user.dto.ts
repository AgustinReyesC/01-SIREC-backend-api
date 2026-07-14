import { IsEmail, IsString, MinLength, MaxLength,IsIn, IsOptional } from 'class-validator'

export class CreateUserDto {
    @IsEmail()
    mail!: string;

    @IsString()
    @MinLength(8)
    password!: string;

    @IsString()
    @MaxLength(50)
    name!: string;

    @IsString()
    @MaxLength(50)
    last_name!: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    second_last_name?: string;

    @IsIn(['author', 'reviewer'])
    role!: 'author' | 'reviewer';
}