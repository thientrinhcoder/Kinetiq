import { Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Body } from "@nestjs/common";
import {
  CreateMemberRequestSchema,
  CreateMemberResponseSchema,
  IssueInviteResponseSchema,
  ListMembersResponseSchema,
  type CreateMemberRequest,
  type CreateMemberResponse,
  type IssueInviteResponse,
  type ListMembersResponse,
} from "@kinetiq/contracts";
import { CurrentSession, Roles, type AuthSession } from "../auth/auth-decorators.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AdminUsersService } from "./admin-users.service.js";

@Controller("admin/users")
@Roles("admin")
export class AdminUsersController {
  constructor(@Inject(AdminUsersService) private readonly members: AdminUsersService) {}

  /** Danh sách tài khoản trong gia đình: Admin trước, rồi theo thời điểm tạo tăng dần. */
  @Get()
  async list(): Promise<ListMembersResponse> {
    return ListMembersResponseSchema.parse({ users: await this.members.listMembers() });
  }

  /** Admin thêm thành viên (vai trò `member`, không mật khẩu); trả 201 kèm link mời. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(CreateMemberRequestSchema)) body: CreateMemberRequest,
  ): Promise<CreateMemberResponse> {
    return CreateMemberResponseSchema.parse(await this.members.createMember(body, session.user.id));
  }

  /** Admin cấp link mời mới cho thành viên (mất máy, link hết hạn); trả 201. */
  @Post(":id/invite")
  @HttpCode(HttpStatus.CREATED)
  async invite(@CurrentSession() session: AuthSession, @Param("id") id: string): Promise<IssueInviteResponse> {
    return IssueInviteResponseSchema.parse(await this.members.issueMemberInvite(id, session.user.id));
  }
}
