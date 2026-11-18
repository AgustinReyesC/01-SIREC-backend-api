import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  let controller: UsersController;
  const usersService = { create: jest.fn(), findOne: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersService }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('GET /users/:id busca el usuario por su número', async () => {
    usersService.findOne.mockResolvedValueOnce({ uid: 4 });
    await expect(controller.findOne('4')).resolves.toEqual({ uid: 4 });
    expect(usersService.findOne).toHaveBeenCalledWith(4);
  });
});
