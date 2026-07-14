import { Controller, Post, Body, Get, Param} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';


@Controller('users')
export class UsersController {

    constructor(private usersService: UsersService) {}

    //crear usuario
    @Post()
    create(@Body() dto: CreateUserDto) {
        return this.usersService.create(dto);
    }

    //getById
    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.usersService.findOne(+id);
    }

    /*
    FALTA PARA MVP:
        GETUSERS
        UPDATEUSERS
        DELETE USERS (CON IS ACTIVE)
        
    */

}
