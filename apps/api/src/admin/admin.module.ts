import { Module } from "@nestjs/common";
import { PasswordService } from "../auth/password.service.js";
import { AdminUsersController } from "./admin-users.controller.js";

@Module({ controllers: [AdminUsersController], providers: [PasswordService] })
export class AdminModule {}
