import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Put } from "@nestjs/common";
import type { ManualBodyMeasurement, ManualBodyMeasurementListResponse, UpsertBodyMeasurementRequest } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { MeasureDateParamPipe, UpsertBodyMeasurementBodyPipe } from "./body-measurements-body.pipe.js";
import { BodyMeasurementsService } from "./body-measurements.service.js";

/**
 * Số đo cơ thể tự nhập theo từng lần khám của chính người đang đăng nhập; không nhận mã người dùng từ ngoài.
 * Như `ProfileController`, route này bị chặn khi đang dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED).
 */
@Controller("me/body-measurements")
export class BodyMeasurementsController {
  constructor(@Inject(BodyMeasurementsService) private readonly measurements: BodyMeasurementsService) {}

  /** Mới nhất trước; chưa có lần khám nào thì `{ measurements: [] }`. */
  @Get()
  async list(@CurrentSession() session: AuthSession): Promise<ManualBodyMeasurementListResponse> {
    return { measurements: await this.measurements.list(session) };
  }

  /** Thêm hoặc thay lần khám ngày `:date`; 503 khi chưa xếp được job tính lại điểm. */
  @Put(":date")
  upsert(
    @CurrentSession() session: AuthSession,
    @Param("date", new MeasureDateParamPipe()) date: string,
    @Body(new UpsertBodyMeasurementBodyPipe()) body: UpsertBodyMeasurementRequest,
  ): Promise<ManualBodyMeasurement> {
    return this.measurements.upsert(session, date, body);
  }

  @Delete(":date")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentSession() session: AuthSession, @Param("date", new MeasureDateParamPipe()) date: string): Promise<void> {
    return this.measurements.remove(session, date);
  }
}
