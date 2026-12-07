import { Module } from "@nestjs/common";
import { PasswordService } from "../auth/password.service.js";
import { AdminUsersController } from "./admin-users.controller.js";
import { AdminUsersService } from "./admin-users.service.js";

@Module({ controllers: [AdminUsersController], providers: [PasswordService, AdminUsersService] })
export class AdminModule {}
