import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post } from "@nestjs/common";
import {
  AdminResetPasswordRequestSchema,
  CreateMemberRequestSchema,
  CreateMemberResponseSchema,
  ListMembersResponseSchema,
  type AdminResetPasswordRequest,
  type CreateMemberRequest,
  type CreateMemberResponse,
  type ListMembersResponse,
} from "@kinetiq/contracts";
import { CurrentSession, Roles, type AuthSession } from "../auth/auth-decorators.js";
import { PasswordService } from "../auth/password.service.js";
import { PasswordBodyPipe } from "../common/password-body.pipe.js";
import { AdminUsersService } from "./admin-users.service.js";

@Controller("admin/users")
@Roles("admin")
export class AdminUsersController {
  constructor(
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(AdminUsersService) private readonly members: AdminUsersService,
  ) {}

  /** Danh sách tài khoản trong gia đình: Admin trước, rồi theo thời điểm tạo tăng dần. */
  @Get()
  async list(): Promise<ListMembersResponse> {
    return ListMembersResponseSchema.parse({ users: await this.members.listMembers() });
  }

  /** Admin thêm thành viên (vai trò `member`, phải đổi mật khẩu tạm ở lần đăng nhập đầu); trả 201. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body(new PasswordBodyPipe(CreateMemberRequestSchema, "temporaryPassword")) body: CreateMemberRequest,
  ): Promise<CreateMemberResponse> {
    return CreateMemberResponseSchema.parse({ user: await this.members.createMember(body) });
  }

  /** Admin đặt mật khẩu tạm cho thành viên theo email; thành công trả 204. */
  @Post("reset-password")
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(
    @CurrentSession() session: AuthSession,
    @Body(new PasswordBodyPipe(AdminResetPasswordRequestSchema, "temporaryPassword")) body: AdminResetPasswordRequest,
  ): Promise<void> {
    await this.passwords.adminResetPassword({
      adminUserId: session.user.id,
      email: body.email,
      temporaryPassword: body.temporaryPassword,
    });
  }
}
