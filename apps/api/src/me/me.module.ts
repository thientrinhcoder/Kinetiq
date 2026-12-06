import { Module } from "@nestjs/common";
import { PasswordService } from "../auth/password.service.js";
import { MeController } from "./me.controller.js";

@Module({ controllers: [MeController], providers: [PasswordService] })
export class MeModule {}
