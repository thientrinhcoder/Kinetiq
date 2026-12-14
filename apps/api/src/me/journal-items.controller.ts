import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Put } from "@nestjs/common";
import type {
  CreateJournalItemRequest,
  JournalItem,
  JournalItemListResponse,
  ReorderJournalItemsRequest,
  UpdateJournalItemRequest,
} from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import {
  createJournalItemBody,
  JournalItemIdParamPipe,
  reorderJournalItemsBody,
  updateJournalItemBody,
} from "./journal-body.pipe.js";
import { JournalItemsService } from "./journal-items.service.js";

/**
 * Danh mục nhật ký của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. Như `ProfileController`,
 * route này bị chặn khi đang dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED). Mục của người khác trả 404.
 */
@Controller("me/journal/items")
export class JournalItemsController {
  constructor(@Inject(JournalItemsService) private readonly items: JournalItemsService) {}

  /** Lần đầu mở thì tạo bộ mục có sẵn; trả mục chưa lưu trữ theo `sortOrder`. */
  @Get()
  async list(@CurrentSession() session: AuthSession): Promise<JournalItemListResponse> {
    return { items: await this.items.list(session) };
  }

  /** Thêm mục riêng, trả 201; đủ 60 mục thì 409. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentSession() session: AuthSession,
    @Body(createJournalItemBody()) body: CreateJournalItemRequest,
  ): Promise<JournalItem> {
    return this.items.create(session, body);
  }

  /** Sắp xếp lại theo danh sách id (đủ các mục chưa lưu trữ); trả danh mục theo thứ tự mới. */
  @Put("order")
  async reorder(
    @CurrentSession() session: AuthSession,
    @Body(reorderJournalItemsBody()) body: ReorderJournalItemsRequest,
  ): Promise<JournalItemListResponse> {
    return { items: await this.items.reorder(session, body) };
  }

  @Patch(":id")
  update(
    @CurrentSession() session: AuthSession,
    @Param("id", new JournalItemIdParamPipe()) id: string,
    @Body(updateJournalItemBody()) body: UpdateJournalItemRequest,
  ): Promise<JournalItem> {
    return this.items.update(session, id, body);
  }

  /** Lưu trữ mục riêng (204); mục có sẵn thì 409. */
  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentSession() session: AuthSession, @Param("id", new JournalItemIdParamPipe()) id: string): Promise<void> {
    return this.items.archive(session, id);
  }
}
