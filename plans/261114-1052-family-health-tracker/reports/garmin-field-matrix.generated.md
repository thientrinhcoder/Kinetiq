# Bảng trường Garmin theo tài khoản (tự sinh)

Sinh bởi `tools/garmin-spike/field-matrix.ts` lúc 2026-11-14T11:42:16.845Z.
Chỉ chứa tên trường và số lần có giá trị (có/xuất hiện), không chứa giá trị đo.
Mẫu dò là từ khoá; xác nhận đường dẫn đúng nghĩa trước khi chép sang `garmin-field-matrix.md`.

## Bốn đầu vào bắt buộc của điểm số

| Đầu vào | owner |
|---|---|
| Giai đoạn nông/sâu/REM/thức | Có<br>`sleep-daily:awakeSleepSeconds` 24/30<br>`sleep-daily:deepSleepSeconds` 24/30<br>`sleep-daily:lightSleepSeconds` 24/30 |
| HRV đêm | Có<br>`hrv-daily:hrvReadings[].hrvValue` 1932/1932<br>`hrv-daily:hrvSummary.baseline.markerValue` 30/30<br>`hrv-daily:hrvSummary.weeklyAvg` 30/30 |
| Nhịp tim nghỉ | Có<br>`heart-rate-daily:lastSevenDaysAvgRestingHeartRate` 30/30<br>`heart-rate-daily:restingHeartRate` 30/30<br>`heart-rate-zones:[].restingHeartRateUsed` 2/2 |
| Nhịp tim trong ngày (chuỗi mẫu) | Có<br>`heart-rate-daily:heartRateValues[][]` 37083/37156 |
| Thời gian theo vùng nhịp tim | Có<br>`activities-search:[].hrTimeInZone_1` 18/18<br>`activities-search:[].hrTimeInZone_2` 18/18<br>`activities-search:[].hrTimeInZone_3` 18/18 |

Nhịp tim trong ngày và thời gian theo vùng là hai cách thay thế nhau: chỉ cần một trong hai.

## Đối chiếu mục 4.6 (trường nguồn G)

| Nhóm | Trường | owner |
|---|---|---|
| Giấc ngủ | Giờ ngủ, giờ dậy | Có<br>`sleep-daily:sleepEndTimestampGMT` 24/30<br>`sleep-daily:sleepEndTimestampLocal` 24/30<br>`sleep-daily:sleepStartTimestampGMT` 24/30 |
| Giấc ngủ | Tổng thời gian ngủ | Có<br>`sleep-daily:sleepTimeSeconds` 24/30<br>`sleep-summaries:[].sleepTimeSeconds` 24/30 |
| Giấc ngủ | Giai đoạn nông/sâu/REM/thức | Có<br>`sleep-daily:awakeSleepSeconds` 24/30<br>`sleep-daily:deepSleepSeconds` 24/30<br>`sleep-daily:lightSleepSeconds` 24/30 |
| Giấc ngủ | Số lần thức | Có<br>`sleep-daily:awakeCount` 24/24<br>`sleep-daily:sleepScores.awakeCount.optimalEnd` 24/24<br>`sleep-daily:sleepScores.awakeCount.optimalStart` 24/24 |
| Giấc ngủ | Độ trằn trọc | Có<br>`sleep-daily:sleepScores.restlessness.optimalEnd` 24/24<br>`sleep-daily:sleepScores.restlessness.optimalStart` 24/24<br>`sleep-daily:sleepScores.restlessness.qualifierKey` 24/24 |
| Giấc ngủ | Ngủ trưa | Có<br>`sleep-daily:nextSleepNeed.napAdjustment` 30/30<br>`sleep-daily:sleepNeed.napAdjustment` 30/30<br>`sleep-summaries:[].nextSleepNeed.napAdjustment` 30/30 |
| Giấc ngủ | Sleep Score | Có<br>`sleep-daily:sleepScoreFeedback` 24/24<br>`sleep-daily:sleepScoreInsight` 24/24<br>`sleep-daily:sleepScorePersonalizedInsight` 24/24 |
| Giấc ngủ | Nhịp thở khi ngủ | Có<br>`sleep-daily:averageRespirationValue` 24/24<br>`sleep-daily:highestRespirationValue` 24/24<br>`sleep-daily:lowestRespirationValue` 24/24 |
| Giấc ngủ | SpO2 | Có<br>`spo2-daily:spO2HourlyAverages[][]` 1593/2139<br>`spo2-daily:spO2HourlyAveragesDescriptorList[].spo2ValueDescIndex` 90/90<br>`spo2-daily:spO2HourlyAveragesDescriptorList[].spo2ValueDescKey` 90/90 |
| Giấc ngủ | Nhịp tim khi ngủ | Có<br>`sleep-daily:avgHeartRate` 24/24<br>`sleep-summaries:[].avgHeartRate` 24/24 |
| Giấc ngủ | Thay đổi nhiệt độ da | Có<br>`activity-detail:splitSummaries[].averageTemperature` 8/8<br>`activity-detail:splitSummaries[].maxTemperature` 8/8<br>`activity-detail:splitSummaries[].minTemperature` 8/8 |
| Hồi phục | HRV đêm | Có<br>`hrv-daily:hrvReadings[].hrvValue` 1932/1932<br>`hrv-daily:hrvSummary.baseline.markerValue` 30/30<br>`hrv-daily:hrvSummary.weeklyAvg` 30/30 |
| Hồi phục | HRV nền 7 ngày | Có<br>`hrv-daily:hrvSummary.baseline.balancedLow` 30/30<br>`hrv-daily:hrvSummary.baseline.balancedUpper` 30/30<br>`hrv-daily:hrvSummary.baseline.lowUpper` 30/30 |
| Hồi phục | HRV Status | Có<br>`hrv-daily:hrvSummary.status` 30/30<br>`hrv-summaries:hrvSummaries[].status` 30/30 |
| Hồi phục | Nhịp tim nghỉ | Có<br>`heart-rate-daily:lastSevenDaysAvgRestingHeartRate` 30/30<br>`heart-rate-daily:restingHeartRate` 30/30<br>`heart-rate-zones:[].restingHeartRateUsed` 2/2 |
| Hồi phục | Body Battery | Có<br>`body-battery:[].bodyBatteryValuesArray[][]` 356/360<br>`body-battery:[].bodyBatteryActivityEvent[].bodyBatteryImpact` 69/69<br>`body-battery:[].bodyBatteryActivityEvent[].durationInMilliseconds` 69/69 |
| Hồi phục | Training Readiness | Không thấy |
| Hồi phục | Thời gian hồi phục | Không thấy |
| Strain, tải | Nhịp tim trong ngày (chuỗi mẫu) | Có<br>`heart-rate-daily:heartRateValues[][]` 37083/37156 |
| Strain, tải | Thời gian theo vùng nhịp tim | Có<br>`activities-search:[].hrTimeInZone_1` 18/18<br>`activities-search:[].hrTimeInZone_2` 18/18<br>`activities-search:[].hrTimeInZone_3` 18/18 |
| Strain, tải | Phút vận động cường độ | Có<br>`daily-summaries:data[].intensityMinutes.goal` 30/30<br>`daily-summaries:data[].intensityMinutes.moderate` 30/30<br>`daily-summaries:data[].intensityMinutes.vigorous` 30/30 |
| Strain, tải | Tải cấp tính | Có<br>`activities-search:[].activityTrainingLoad` 18/18<br>`activity-detail:summaryDTO.activityTrainingLoad` 18/18 |
| Strain, tải | Training Status | Không thấy |
| Strain, tải | Tải hiếu khí/kỵ khí | Không thấy |
| Hoạt động | Loại, thời lượng, quãng đường | Có<br>`activities-search:[].splitSummaries[].distance` 24/24<br>`activities-search:[].splitSummaries[].duration` 24/24<br>`activities-search:[].splitSummaries[].maxDistance` 24/24 |
| Hoạt động | Tốc độ | Có<br>`activities-search:[].splitSummaries[].averageSpeed` 24/24<br>`activities-search:[].splitSummaries[].maxSpeed` 24/24<br>`activity-detail:splitSummaries[].averageSpeed` 24/24 |
| Hoạt động | Nhịp tim hoạt động | Có<br>`activity-detail:splitSummaries[].averageHR` 24/24<br>`activity-detail:splitSummaries[].maxHR` 24/24<br>`activities-search:[].averageHR` 18/18 |
| Hoạt động | Công suất | Có<br>`activity-detail:splitSummaries[].averagePower` 24/24<br>`activity-detail:splitSummaries[].maxPower` 24/24<br>`activity-detail:splitSummaries[].normalizedPower` 24/24 |
| Hoạt động | Guồng chân | Có<br>`activity-detail:splitSummaries[].averageRunCadence` 24/24<br>`activity-detail:splitSummaries[].maxRunCadence` 24/24<br>`activities-search:[].averageRunningCadenceInStepsPerMinute` 6/6 |
| Hoạt động | Độ cao | Có<br>`activities-search:[].splitSummaries[].averageElevationGain` 24/24<br>`activities-search:[].splitSummaries[].elevationLoss` 24/24<br>`activities-search:[].splitSummaries[].maxElevationGain` 24/24 |
| Hoạt động | Lap | Có<br>`activities-search:[].elapsedDuration` 18/18<br>`activities-search:[].lapCount` 18/18<br>`activities-search:[].minActivityLapDuration` 18/18 |
| Hoạt động | Đường GPS | Có<br>`activities-search:[].endLatitude` 9/9<br>`activities-search:[].startLatitude` 9/9<br>`activity-detail:summaryDTO.endLatitude` 9/9 |
| Hoạt động | Training Effect | Có<br>`activities-search:[].aerobicTrainingEffect` 18/18<br>`activities-search:[].aerobicTrainingEffectMessage` 18/18<br>`activities-search:[].anaerobicTrainingEffect` 18/18 |
| Hoạt động | Calo hoạt động | Có<br>`activity-detail:splitSummaries[].bmrCalories` 24/24<br>`activity-detail:splitSummaries[].calories` 24/24<br>`activities-search:[].autoCalcCalories` 18/18 |
| Hoạt động | Bài tập sức mạnh (hiệp, lần, tạ) | Có<br>`activities-search:[].packWeightCalories` 9/9<br>`activity-detail:summaryDTO.packWeightCalories` 9/9<br>`activities-search:[].summarizedExerciseSets[].category` 6/6 |
| Stress | Stress cả ngày | Có<br>`daily-stress:[].values.highStressDuration` 30/30<br>`daily-stress:[].values.lowStressDuration` 30/30<br>`daily-stress:[].values.overallStressLevel` 30/30 |
| Thể lực | VO2 max | Có<br>`vo2max:[].generic.vo2MaxPreciseValue` 4/4<br>`vo2max:[].generic.vo2MaxValue` 4/4 |
| Thể lực | Tuổi thể lực | Có<br>`fitness-age:fitnessAge` 1/1<br>`fitness-age:previousFitnessAge` 1/1 |
| Thể lực | Endurance Score | Không thấy |
| Thể lực | Hill Score | Không thấy |
| Thể lực | Ngưỡng lactate | Có<br>`heart-rate-zones:[].lactateThresholdHeartRateUsed` 2/2 |
| Thể lực | Dự đoán thành tích | Không thấy |
| Thể lực | Thích nghi nhiệt, độ cao | Không thấy |
| Sinh hoạt | Bước chân | Có<br>`daily-steps:[].totalSteps` 30/30<br>`daily-summaries:data[].movement.steps.distanceInMeters` 30/30<br>`daily-summaries:data[].movement.steps.goal` 30/30 |
| Sinh hoạt | Tầng leo | Có<br>`daily-summaries:data[].movement.floorsAscended.distanceInMeters` 30/30<br>`daily-summaries:data[].movement.floorsAscended.goal` 30/30<br>`daily-summaries:data[].movement.floorsAscended.value` 30/30 |
| Sinh hoạt | Calo hoạt động và nghỉ | Không thấy |
| Sinh hoạt | Thời gian ít vận động | Không thấy |
| Cơ thể | Cân nặng, mỡ, cơ, nước, BMI | Trường có nhưng rỗng<br>`weight:nextDateWeight` |
| Dinh dưỡng | Lượng nước | Không thấy |
| Dinh dưỡng | Bữa ăn, calo (Garmin nutrition) | Có<br>`food-logs:mealDetails[].mealNutritionGoals.adjustedCalories` 4/4<br>`food-logs:mealDetails[].mealNutritionGoals.adjustedCarbs` 4/4<br>`food-logs:mealDetails[].mealNutritionGoals.adjustedFat` 4/4 |
| Sức khoẻ phụ nữ | Chu kỳ, giai đoạn | Không thấy |
| Thiết bị | Mẫu thiết bị, thời gian đeo | Có<br>`daily-summaries:data[].includesWellnessData` 30/30 |

## Phụ lục: mọi đường dẫn trường theo endpoint

### activities-search (129 trường)

| Đường dẫn | owner |
|---|---|
| `[].activeSets` | 2/2 |
| `[].activityId` | 18/18 |
| `[].activityName` | 18/18 |
| `[].activityTrainingLoad` | 18/18 |
| `[].activityType.parentTypeId` | 18/18 |
| `[].activityType.typeId` | 18/18 |
| `[].activityType.typeKey` | 18/18 |
| `[].activityUUID` | 18/18 |
| `[].aerobicTrainingEffect` | 18/18 |
| `[].aerobicTrainingEffectMessage` | 18/18 |
| `[].anaerobicTrainingEffect` | 18/18 |
| `[].anaerobicTrainingEffectMessage` | 18/18 |
| `[].autoCalcCalories` | 18/18 |
| `[].averageHR` | 18/18 |
| `[].averageRunningCadenceInStepsPerMinute` | 6/6 |
| `[].averageSpeed` | 12/12 |
| `[].avgElevation` | 12/12 |
| `[].avgGradeAdjustedSpeed` | 6/6 |
| `[].avgGroundContactTime` | 6/6 |
| `[].avgPower` | 6/6 |
| `[].avgStrideLength` | 6/6 |
| `[].avgVerticalOscillation` | 6/6 |
| `[].avgVerticalRatio` | 6/6 |
| `[].beginTimestamp` | 18/18 |
| `[].bmrCalories` | 18/18 |
| `[].calories` | 18/18 |
| `[].decoDive` | 18/18 |
| `[].differenceBodyBattery` | 16/16 |
| `[].distance` | 12/12 |
| `[].duration` | 18/18 |
| `[].elapsedDuration` | 18/18 |
| `[].elevationCorrected` | 18/18 |
| `[].elevationGain` | 9/9 |
| `[].elevationLoss` | 9/9 |
| `[].endLatitude` | 9/9 |
| `[].endLongitude` | 9/9 |
| `[].endTimeGMT` | 18/18 |
| `[].eventType.typeId` | 18/18 |
| `[].eventType.typeKey` | 18/18 |
| `[].fastestSplit_1000` | 6/6 |
| `[].fastestSplit_10000` | 2/2 |
| `[].fastestSplit_1609` | 6/6 |
| `[].fastestSplit_21098` | 1/1 |
| `[].fastestSplit_5000` | 5/5 |
| `[].favorite` | 18/18 |
| `[].hasImages` | 18/18 |
| `[].hasVideo` | 18/18 |
| `[].hrTimeInZone_1` | 18/18 |
| `[].hrTimeInZone_2` | 18/18 |
| `[].hrTimeInZone_3` | 18/18 |
| `[].hrTimeInZone_4` | 18/18 |
| `[].hrTimeInZone_5` | 18/18 |
| `[].isAutoCalcCalories` | 18/18 |
| `[].isDecoDive` | 18/18 |
| `[].isElevationCorrected` | 18/18 |
| `[].isFavorite` | 18/18 |
| `[].isManualActivity` | 18/18 |
| `[].isPR` | 18/18 |
| `[].isParent` | 18/18 |
| `[].lapCount` | 18/18 |
| `[].locationName` | 9/9 |
| `[].manualActivity` | 18/18 |
| `[].manufacturer` | 18/18 |
| `[].maxDoubleCadence` | 6/6 |
| `[].maxElevation` | 9/9 |
| `[].maxHR` | 18/18 |
| `[].maxPower` | 6/6 |
| `[].maxRunningCadenceInStepsPerMinute` | 6/6 |
| `[].maxSpeed` | 9/9 |
| `[].maxTemperature` | 3/3 |
| `[].maxVerticalSpeed` | 9/9 |
| `[].minActivityLapDuration` | 18/18 |
| `[].minElevation` | 9/9 |
| `[].minTemperature` | 3/3 |
| `[].moderateIntensityMinutes` | 14/14 |
| `[].movingDuration` | 18/18 |
| `[].normPower` | 6/6 |
| `[].ownerDisplayName` | 18/18 |
| `[].ownerFullName` | 18/18 |
| `[].ownerId` | 18/18 |
| `[].ownerProfileImageUrlLarge` | 18/18 |
| `[].ownerProfileImageUrlMedium` | 18/18 |
| `[].ownerProfileImageUrlSmall` | 18/18 |
| `[].packWeightCalories` | 9/9 |
| `[].parent` | 18/18 |
| `[].powerTimeInZone_1` | 6/6 |
| `[].powerTimeInZone_2` | 6/6 |
| `[].powerTimeInZone_3` | 6/6 |
| `[].powerTimeInZone_4` | 6/6 |
| `[].powerTimeInZone_5` | 6/6 |
| `[].pr` | 18/18 |
| `[].privacy.typeId` | 18/18 |
| `[].privacy.typeKey` | 18/18 |
| `[].qualifyingDive` | 18/18 |
| `[].splitSummaries[].averageElevationGain` | 24/24 |
| `[].splitSummaries[].averageSpeed` | 24/24 |
| `[].splitSummaries[].avgGroundContactTime` | 17/17 |
| `[].splitSummaries[].avgStepFrequency` | 24/24 |
| `[].splitSummaries[].avgStepLength` | 18/18 |
| `[].splitSummaries[].distance` | 24/24 |
| `[].splitSummaries[].duration` | 24/24 |
| `[].splitSummaries[].elevationLoss` | 24/24 |
| `[].splitSummaries[].maxDistance` | 24/24 |
| `[].splitSummaries[].maxDistanceWithPrecision` | 24/24 |
| `[].splitSummaries[].maxElevationGain` | 24/24 |
| `[].splitSummaries[].maxSpeed` | 24/24 |
| `[].splitSummaries[].noOfSplits` | 24/24 |
| `[].splitSummaries[].splitType` | 24/24 |
| `[].splitSummaries[].totalAscent` | 24/24 |
| `[].splitSummaries[].verticalOscillation` | 18/18 |
| `[].splitSummaries[].verticalRatio` | 18/18 |
| `[].sportTypeId` | 18/18 |
| `[].startLatitude` | 9/9 |
| `[].startLongitude` | 9/9 |
| `[].startTimeGMT` | 18/18 |
| `[].startTimeLocal` | 18/18 |
| `[].steps` | 11/11 |
| `[].summarizedExerciseSets[].category` | 6/6 |
| `[].summarizedExerciseSets[].duration` | 6/6 |
| `[].summarizedExerciseSets[].maxWeight` | 6/6 |
| `[].summarizedExerciseSets[].reps` | 6/6 |
| `[].summarizedExerciseSets[].sets` | 6/6 |
| `[].summarizedExerciseSets[].subCategory` | 1/1 |
| `[].summarizedExerciseSets[].volume` | 6/6 |
| `[].totalReps` | 2/2 |
| `[].totalSets` | 2/2 |
| `[].trainingEffectLabel` | 18/18 |
| `[].vigorousIntensityMinutes` | 14/14 |
| `[].waterEstimated` | 18/18 |

### activity-detail (151 trường)

| Đường dẫn | owner |
|---|---|
| `accessControlRuleDTO.typeId` | 18/18 |
| `accessControlRuleDTO.typeKey` | 18/18 |
| `activityId` | 18/18 |
| `activityName` | 18/18 |
| `activityTypeDTO.parentTypeId` | 18/18 |
| `activityTypeDTO.typeId` | 18/18 |
| `activityTypeDTO.typeKey` | 18/18 |
| `activityUUID.uuid` | 18/18 |
| `description` | 0/2 |
| `eventTypeDTO.typeId` | 18/18 |
| `eventTypeDTO.typeKey` | 18/18 |
| `isMultiSportParent` | 18/18 |
| `locationName` | 9/9 |
| `metadataDTO.activityImages[].expirationTimestamp` | 0/1 |
| `metadataDTO.activityImages[].imageId` | 1/1 |
| `metadataDTO.activityImages[].latitude` | 0/1 |
| `metadataDTO.activityImages[].longitude` | 0/1 |
| `metadataDTO.activityImages[].mediumUrl` | 1/1 |
| `metadataDTO.activityImages[].photoDate` | 0/1 |
| `metadataDTO.activityImages[].smallUrl` | 1/1 |
| `metadataDTO.activityImages[].url` | 1/1 |
| `metadataDTO.autoCalcCalories` | 18/18 |
| `metadataDTO.calendarEventInfo` | 0/18 |
| `metadataDTO.elevationCorrected` | 18/18 |
| `metadataDTO.favorite` | 18/18 |
| `metadataDTO.fileFormat.formatId` | 18/18 |
| `metadataDTO.fileFormat.formatKey` | 18/18 |
| `metadataDTO.gcj02` | 18/18 |
| `metadataDTO.hasMultiDayActivities` | 18/18 |
| `metadataDTO.hasRunPowerWindData` | 6/18 |
| `metadataDTO.isOriginal` | 18/18 |
| `metadataDTO.lapCount` | 18/18 |
| `metadataDTO.lastUpdateDate` | 18/18 |
| `metadataDTO.manualActivity` | 18/18 |
| `metadataDTO.manufacturer` | 18/18 |
| `metadataDTO.personalRecord` | 18/18 |
| `metadataDTO.runPowerWindDataEnabled` | 6/18 |
| `metadataDTO.sensors` | 0/18 |
| `metadataDTO.specializedWorkoutCategories[]` | 2/2 |
| `metadataDTO.trimmed` | 18/18 |
| `metadataDTO.uploadedDate` | 18/18 |
| `metadataDTO.userInfoDto.displayname` | 18/18 |
| `metadataDTO.userInfoDto.fullname` | 18/18 |
| `metadataDTO.userInfoDto.profileImageUrlLarge` | 18/18 |
| `metadataDTO.userInfoDto.profileImageUrlMedium` | 18/18 |
| `metadataDTO.userInfoDto.profileImageUrlSmall` | 18/18 |
| `metadataDTO.userInfoDto.userPro` | 18/18 |
| `metadataDTO.userInfoDto.userProfilePk` | 18/18 |
| `metadataDTO.videoUrl` | 0/18 |
| `splitSummaries[].averageElevationGain` | 24/24 |
| `splitSummaries[].averageHR` | 24/24 |
| `splitSummaries[].averageMovingSpeed` | 18/18 |
| `splitSummaries[].averagePower` | 24/24 |
| `splitSummaries[].averageRunCadence` | 24/24 |
| `splitSummaries[].averageSpeed` | 24/24 |
| `splitSummaries[].averageTemperature` | 8/8 |
| `splitSummaries[].avgForce` | 24/24 |
| `splitSummaries[].avgGradeAdjustedSpeed` | 24/24 |
| `splitSummaries[].avgStepFrequency` | 24/24 |
| `splitSummaries[].avgStepLength` | 18/18 |
| `splitSummaries[].avgVerticalSpeed` | 24/24 |
| `splitSummaries[].bmrCalories` | 24/24 |
| `splitSummaries[].calories` | 24/24 |
| `splitSummaries[].distance` | 24/24 |
| `splitSummaries[].duration` | 24/24 |
| `splitSummaries[].elevationGain` | 24/24 |
| `splitSummaries[].elevationLoss` | 24/24 |
| `splitSummaries[].groundContactTime` | 17/17 |
| `splitSummaries[].maxDistance` | 24/24 |
| `splitSummaries[].maxDistanceWithPrecision` | 24/24 |
| `splitSummaries[].maxElevationGain` | 24/24 |
| `splitSummaries[].maxForce` | 24/24 |
| `splitSummaries[].maxHR` | 24/24 |
| `splitSummaries[].maxPower` | 24/24 |
| `splitSummaries[].maxRunCadence` | 24/24 |
| `splitSummaries[].maxSpeed` | 24/24 |
| `splitSummaries[].maxTemperature` | 8/8 |
| `splitSummaries[].minTemperature` | 8/8 |
| `splitSummaries[].movingDuration` | 24/24 |
| `splitSummaries[].noOfSplits` | 24/24 |
| `splitSummaries[].normalizedForce` | 24/24 |
| `splitSummaries[].normalizedPower` | 24/24 |
| `splitSummaries[].splitType` | 24/24 |
| `splitSummaries[].strideLength` | 22/22 |
| `splitSummaries[].totalExerciseReps` | 24/24 |
| `splitSummaries[].verticalOscillation` | 18/18 |
| `splitSummaries[].verticalRatio` | 18/18 |
| `summaryDTO.activeSets` | 2/2 |
| `summaryDTO.activityTrainingLoad` | 18/18 |
| `summaryDTO.aerobicTrainingEffectMessage` | 18/18 |
| `summaryDTO.anaerobicTrainingEffect` | 18/18 |
| `summaryDTO.anaerobicTrainingEffectMessage` | 18/18 |
| `summaryDTO.averageHR` | 18/18 |
| `summaryDTO.averageMovingSpeed` | 10/10 |
| `summaryDTO.averagePower` | 6/6 |
| `summaryDTO.averageRunCadence` | 6/6 |
| `summaryDTO.averageSpeed` | 12/12 |
| `summaryDTO.averageTemperature` | 3/3 |
| `summaryDTO.avgElevation` | 12/12 |
| `summaryDTO.avgGradeAdjustedSpeed` | 6/6 |
| `summaryDTO.beginPotentialStamina` | 6/6 |
| `summaryDTO.bmrCalories` | 18/18 |
| `summaryDTO.calories` | 18/18 |
| `summaryDTO.differenceBodyBattery` | 16/16 |
| `summaryDTO.directWorkoutComplianceScore` | 1/1 |
| `summaryDTO.directWorkoutFeel` | 1/1 |
| `summaryDTO.directWorkoutRpe` | 1/1 |
| `summaryDTO.distance` | 12/12 |
| `summaryDTO.duration` | 18/18 |
| `summaryDTO.elapsedDuration` | 18/18 |
| `summaryDTO.elevationGain` | 9/9 |
| `summaryDTO.elevationLoss` | 9/9 |
| `summaryDTO.endLatitude` | 9/9 |
| `summaryDTO.endLongitude` | 9/9 |
| `summaryDTO.endPotentialStamina` | 6/6 |
| `summaryDTO.groundContactTime` | 6/6 |
| `summaryDTO.impactLoad` | 6/6 |
| `summaryDTO.maxElevation` | 9/9 |
| `summaryDTO.maxHR` | 18/18 |
| `summaryDTO.maxPower` | 6/6 |
| `summaryDTO.maxRunCadence` | 6/6 |
| `summaryDTO.maxSpeed` | 9/9 |
| `summaryDTO.maxTemperature` | 3/3 |
| `summaryDTO.maxVerticalSpeed` | 9/9 |
| `summaryDTO.minActivityLapDuration` | 18/18 |
| `summaryDTO.minAvailableStamina` | 6/6 |
| `summaryDTO.minElevation` | 9/9 |
| `summaryDTO.minHR` | 18/18 |
| `summaryDTO.minPower` | 6/6 |
| `summaryDTO.minTemperature` | 3/3 |
| `summaryDTO.moderateIntensityMinutes` | 14/14 |
| `summaryDTO.movingDuration` | 18/18 |
| `summaryDTO.normalizedPower` | 6/6 |
| `summaryDTO.packWeightCalories` | 9/9 |
| `summaryDTO.recoveryHeartRate` | 2/2 |
| `summaryDTO.startLatitude` | 9/9 |
| `summaryDTO.startLongitude` | 9/9 |
| `summaryDTO.startTimeGMT` | 18/18 |
| `summaryDTO.startTimeLocal` | 18/18 |
| `summaryDTO.steps` | 11/11 |
| `summaryDTO.strideLength` | 6/6 |
| `summaryDTO.totalExerciseReps` | 2/2 |
| `summaryDTO.totalWork` | 6/6 |
| `summaryDTO.trainingEffect` | 18/18 |
| `summaryDTO.trainingEffectLabel` | 18/18 |
| `summaryDTO.verticalOscillation` | 6/6 |
| `summaryDTO.verticalRatio` | 6/6 |
| `summaryDTO.vigorousIntensityMinutes` | 14/14 |
| `summaryDTO.waterEstimated` | 18/18 |
| `timeZoneUnitDTO.timeZone` | 18/18 |
| `userProfileId` | 18/18 |

### activity-types (2 trường)

| Đường dẫn | owner |
|---|---|
| `[].key` | 153/153 |
| `[].parent` | 137/137 |

### activity-workouts (22 trường)

| Đường dẫn | owner |
|---|---|
| `[].index` | 2/2 |
| `[].manufacturer` | 1/2 |
| `[].multisportSet` | 0/2 |
| `[].sport` | 2/2 |
| `[].steps[].durationType` | 1/1 |
| `[].steps[].durationValue` | 1/1 |
| `[].steps[].equipmentType` | 0/1 |
| `[].steps[].exerciseCategory` | 0/1 |
| `[].steps[].exerciseName` | 0/1 |
| `[].steps[].exerciseWeightValue` | 0/1 |
| `[].steps[].intensity` | 1/1 |
| `[].steps[].name` | 0/1 |
| `[].steps[].notes` | 0/1 |
| `[].steps[].stepIndex` | 1/1 |
| `[].steps[].targetType` | 1/1 |
| `[].steps[].targetValue` | 1/1 |
| `[].steps[].targetValueHigh` | 1/1 |
| `[].steps[].targetValueLow` | 1/1 |
| `[].steps[].weightDisplayUnit` | 0/1 |
| `[].timeCreated` | 1/2 |
| `[].workoutName` | 1/2 |
| `[].workoutPhrase` | 2/2 |

### body-battery (25 trường)

| Đường dẫn | owner |
|---|---|
| `[].bodyBatteryActivityEvent[].bodyBatteryImpact` | 69/69 |
| `[].bodyBatteryActivityEvent[].durationInMilliseconds` | 69/69 |
| `[].bodyBatteryActivityEvent[].eventStartTimeGmt` | 69/69 |
| `[].bodyBatteryActivityEvent[].eventType` | 69/69 |
| `[].bodyBatteryActivityEvent[].feedbackType` | 69/69 |
| `[].bodyBatteryActivityEvent[].shortFeedback` | 69/69 |
| `[].bodyBatteryActivityEvent[].timezoneOffset` | 69/69 |
| `[].bodyBatteryDynamicFeedbackEvent.bodyBatteryLevel` | 30/30 |
| `[].bodyBatteryDynamicFeedbackEvent.eventTimestampGmt` | 30/30 |
| `[].bodyBatteryDynamicFeedbackEvent.feedbackLongType` | 30/30 |
| `[].bodyBatteryDynamicFeedbackEvent.feedbackShortType` | 30/30 |
| `[].bodyBatteryValueDescriptorDTOList[].bodyBatteryValueDescriptorIndex` | 60/60 |
| `[].bodyBatteryValueDescriptorDTOList[].bodyBatteryValueDescriptorKey` | 60/60 |
| `[].bodyBatteryValuesArray[][]` | 356/360 |
| `[].charged` | 30/30 |
| `[].date` | 30/30 |
| `[].drained` | 30/30 |
| `[].endOfDayBodyBatteryDynamicFeedbackEvent.bodyBatteryLevel` | 30/30 |
| `[].endOfDayBodyBatteryDynamicFeedbackEvent.eventTimestampGmt` | 30/30 |
| `[].endOfDayBodyBatteryDynamicFeedbackEvent.feedbackLongType` | 30/30 |
| `[].endOfDayBodyBatteryDynamicFeedbackEvent.feedbackShortType` | 30/30 |
| `[].endTimestampGMT` | 30/30 |
| `[].endTimestampLocal` | 30/30 |
| `[].startTimestampGMT` | 30/30 |
| `[].startTimestampLocal` | 30/30 |

### daily-steps (4 trường)

| Đường dẫn | owner |
|---|---|
| `[].calendarDate` | 30/30 |
| `[].stepGoal` | 30/30 |
| `[].totalDistance` | 30/30 |
| `[].totalSteps` | 30/30 |

### daily-stress (6 trường)

| Đường dẫn | owner |
|---|---|
| `[].calendarDate` | 30/30 |
| `[].values.highStressDuration` | 30/30 |
| `[].values.lowStressDuration` | 30/30 |
| `[].values.mediumStressDuration` | 29/30 |
| `[].values.overallStressLevel` | 30/30 |
| `[].values.restStressDuration` | 30/30 |

### daily-summaries (83 trường)

| Đường dẫn | owner |
|---|---|
| `data[].bodyBattery.activityEvents[].bodyBatteryImpact` | 69/69 |
| `data[].bodyBattery.activityEvents[].deviceId` | 69/69 |
| `data[].bodyBattery.activityEvents[].durationInMillis` | 69/69 |
| `data[].bodyBattery.activityEvents[].eventStartTimeGmt` | 69/69 |
| `data[].bodyBattery.activityEvents[].eventStartTimeLocal` | 69/69 |
| `data[].bodyBattery.activityEvents[].eventType` | 69/69 |
| `data[].bodyBattery.activityEvents[].feedbackType` | 69/69 |
| `data[].bodyBattery.activityEvents[].shortFeedback` | 69/69 |
| `data[].bodyBattery.chargedValue` | 30/30 |
| `data[].bodyBattery.drainedValue` | 30/30 |
| `data[].bodyBattery.dynamicFeedbackEvent.bodyBatteryLevel` | 30/30 |
| `data[].bodyBattery.dynamicFeedbackEvent.eventTimestampGmt` | 30/30 |
| `data[].bodyBattery.dynamicFeedbackEvent.feedbackLongType` | 30/30 |
| `data[].bodyBattery.dynamicFeedbackEvent.feedbackShortType` | 30/30 |
| `data[].bodyBattery.endOfDayDynamicFeedbackEvent.bodyBatteryLevel` | 30/30 |
| `data[].bodyBattery.endOfDayDynamicFeedbackEvent.eventTimestampGmt` | 30/30 |
| `data[].bodyBattery.endOfDayDynamicFeedbackEvent.feedbackLongType` | 30/30 |
| `data[].bodyBattery.endOfDayDynamicFeedbackEvent.feedbackShortType` | 30/30 |
| `data[].bodyBattery.featureVersion` | 30/30 |
| `data[].bodyBattery.latestValue` | 30/30 |
| `data[].bodyBattery.maxValue` | 30/30 |
| `data[].bodyBattery.minValue` | 30/30 |
| `data[].calendarDate` | 30/30 |
| `data[].calories.burnedActive` | 30/30 |
| `data[].calories.burnedResting` | 30/30 |
| `data[].calories.burnedTotal` | 30/30 |
| `data[].heartRate.alertCount` | 1/1 |
| `data[].heartRate.maxValue` | 30/30 |
| `data[].heartRate.minValue` | 30/30 |
| `data[].heartRate.restingValue` | 30/30 |
| `data[].hydration.consumedInFractionalMl` | 14/14 |
| `data[].hydration.consumedInMl` | 14/14 |
| `data[].hydration.goalInFractionalMl` | 14/14 |
| `data[].hydration.goalInMl` | 14/14 |
| `data[].includesActivityData` | 30/30 |
| `data[].includesWellnessData` | 30/30 |
| `data[].intensityMinutes.goal` | 30/30 |
| `data[].intensityMinutes.moderate` | 30/30 |
| `data[].intensityMinutes.vigorous` | 30/30 |
| `data[].movement.floorsAscended.distanceInMeters` | 30/30 |
| `data[].movement.floorsAscended.goal` | 30/30 |
| `data[].movement.floorsAscended.value` | 30/30 |
| `data[].movement.floorsDescended.distanceInMeters` | 30/30 |
| `data[].movement.floorsDescended.value` | 30/30 |
| `data[].movement.steps.distanceInMeters` | 30/30 |
| `data[].movement.steps.goal` | 30/30 |
| `data[].movement.steps.value` | 30/30 |
| `data[].pulseOx.avgAltitudeInMeters` | 30/30 |
| `data[].pulseOx.avgValue` | 28/28 |
| `data[].pulseOx.latestTimestampGmt` | 28/28 |
| `data[].pulseOx.latestTimestampLocal` | 28/28 |
| `data[].pulseOx.latestValue` | 28/28 |
| `data[].pulseOx.minValue` | 28/28 |
| `data[].respiration.algorithmVersion` | 30/30 |
| `data[].respiration.avgValue` | 30/30 |
| `data[].respiration.latestTimestampGmt` | 30/30 |
| `data[].respiration.latestValue` | 30/30 |
| `data[].respiration.maxValue` | 30/30 |
| `data[].respiration.minValue` | 30/30 |
| `data[].source` | 30/30 |
| `data[].stress.activityDurationInMillis` | 30/30 |
| `data[].stress.activityProportion` | 30/30 |
| `data[].stress.avgLevel` | 30/30 |
| `data[].stress.highStressDurationInMillis` | 30/30 |
| `data[].stress.highStressProportion` | 30/30 |
| `data[].stress.lowStressDurationInMillis` | 30/30 |
| `data[].stress.lowStressProportion` | 30/30 |
| `data[].stress.maxLevel` | 30/30 |
| `data[].stress.mediumStressDurationInMillis` | 29/29 |
| `data[].stress.mediumStressProportion` | 30/30 |
| `data[].stress.qualifier` | 30/30 |
| `data[].stress.restDurationInMillis` | 30/30 |
| `data[].stress.restProportion` | 30/30 |
| `data[].stress.totalDurationInMillis` | 30/30 |
| `data[].stress.uncategorizedDurationInMillis` | 30/30 |
| `data[].stress.uncategorizedProportion` | 30/30 |
| `data[].userProfilePk` | 30/30 |
| `data[].uuid` | 30/30 |
| `data[].wellnessChronology.endTimestampGmt` | 30/30 |
| `data[].wellnessChronology.endTimestampLocal` | 30/30 |
| `data[].wellnessChronology.startTimestampGmt` | 30/30 |
| `data[].wellnessChronology.startTimestampLocal` | 30/30 |
| `data[].wellnessChronology.totalDurationInMillis` | 30/30 |

### fitness-age (15 trường)

| Đường dẫn | owner |
|---|---|
| `chronologicalAge` | 1/1 |
| `components.bmi.lastMeasurementDate` | 1/1 |
| `components.bmi.stale` | 1/1 |
| `components.bmi.value` | 1/1 |
| `components.rhr.stale` | 1/1 |
| `components.rhr.value` | 1/1 |
| `components.vigorousDaysAvg.numOfWeeksForIm` | 1/1 |
| `components.vigorousDaysAvg.stale` | 1/1 |
| `components.vigorousDaysAvg.value` | 1/1 |
| `components.vigorousMinutesAvg.numOfWeeksForIm` | 1/1 |
| `components.vigorousMinutesAvg.stale` | 1/1 |
| `components.vigorousMinutesAvg.value` | 1/1 |
| `fitnessAge` | 1/1 |
| `lastUpdated` | 1/1 |
| `previousFitnessAge` | 1/1 |

### food-logs (19 trường)

| Đường dẫn | owner |
|---|---|
| `dailyNutritionGoals.adjustedCalories` | 1/1 |
| `dailyNutritionGoals.adjustedCarbs` | 1/1 |
| `dailyNutritionGoals.adjustedFat` | 1/1 |
| `dailyNutritionGoals.adjustedProtein` | 1/1 |
| `dailyNutritionGoals.calories` | 1/1 |
| `dailyNutritionGoals.carbs` | 1/1 |
| `dailyNutritionGoals.fat` | 1/1 |
| `dailyNutritionGoals.protein` | 1/1 |
| `dayEndTime` | 1/1 |
| `dayStartTime` | 1/1 |
| `mealDate` | 1/1 |
| `mealDetails[].mealNutritionGoals.adjustedCalories` | 4/4 |
| `mealDetails[].mealNutritionGoals.adjustedCarbs` | 4/4 |
| `mealDetails[].mealNutritionGoals.adjustedFat` | 4/4 |
| `mealDetails[].mealNutritionGoals.adjustedProtein` | 4/4 |
| `mealDetails[].mealNutritionGoals.calories` | 4/4 |
| `mealDetails[].mealNutritionGoals.carbs` | 4/4 |
| `mealDetails[].mealNutritionGoals.fat` | 4/4 |
| `mealDetails[].mealNutritionGoals.protein` | 4/4 |

### heart-rate-daily (15 trường)

| Đường dẫn | owner |
|---|---|
| `abnormalHRValuesArray[][]` | 4/4 |
| `abnormalHrThresholdValue` | 1/1 |
| `calendarDate` | 30/30 |
| `endTimestampGMT` | 30/30 |
| `endTimestampLocal` | 30/30 |
| `heartRateValueDescriptors[].index` | 60/60 |
| `heartRateValueDescriptors[].key` | 60/60 |
| `heartRateValues[][]` | 37083/37156 |
| `lastSevenDaysAvgRestingHeartRate` | 30/30 |
| `maxHeartRate` | 30/30 |
| `minHeartRate` | 30/30 |
| `restingHeartRate` | 30/30 |
| `startTimestampGMT` | 30/30 |
| `startTimestampLocal` | 30/30 |
| `userProfilePK` | 30/30 |

### heart-rate-zones (11 trường)

| Đường dẫn | owner |
|---|---|
| `[].lactateThresholdHeartRateUsed` | 2/2 |
| `[].maxHeartRateUsed` | 2/2 |
| `[].restingHeartRateUsed` | 2/2 |
| `[].restingHrAutoUpdateUsed` | 2/2 |
| `[].sport` | 2/2 |
| `[].trainingMethod` | 2/2 |
| `[].zone1Floor` | 2/2 |
| `[].zone2Floor` | 2/2 |
| `[].zone3Floor` | 2/2 |
| `[].zone4Floor` | 2/2 |
| `[].zone5Floor` | 2/2 |

### hrv-daily (23 trường)

| Đường dẫn | owner |
|---|---|
| `endTimestampGMT` | 30/30 |
| `endTimestampLocal` | 30/30 |
| `hrvReadings[].hrvValue` | 1932/1932 |
| `hrvReadings[].readingTimeGMT` | 1932/1932 |
| `hrvReadings[].readingTimeLocal` | 1932/1932 |
| `hrvSummary.baseline.balancedLow` | 30/30 |
| `hrvSummary.baseline.balancedUpper` | 30/30 |
| `hrvSummary.baseline.lowUpper` | 30/30 |
| `hrvSummary.baseline.markerValue` | 30/30 |
| `hrvSummary.calendarDate` | 30/30 |
| `hrvSummary.createTimeStamp` | 30/30 |
| `hrvSummary.feedbackPhrase` | 30/30 |
| `hrvSummary.lastNight5MinHigh` | 24/30 |
| `hrvSummary.lastNightAvg` | 24/30 |
| `hrvSummary.status` | 30/30 |
| `hrvSummary.weeklyAvg` | 30/30 |
| `sleepEndTimestampGMT` | 24/30 |
| `sleepEndTimestampLocal` | 24/30 |
| `sleepStartTimestampGMT` | 24/30 |
| `sleepStartTimestampLocal` | 24/30 |
| `startTimestampGMT` | 30/30 |
| `startTimestampLocal` | 30/30 |
| `userProfilePk` | 30/30 |

### hrv-summaries (12 trường)

| Đường dẫn | owner |
|---|---|
| `hrvSummaries[].baseline.balancedLow` | 30/30 |
| `hrvSummaries[].baseline.balancedUpper` | 30/30 |
| `hrvSummaries[].baseline.lowUpper` | 30/30 |
| `hrvSummaries[].baseline.markerValue` | 30/30 |
| `hrvSummaries[].calendarDate` | 30/30 |
| `hrvSummaries[].createTimeStamp` | 30/30 |
| `hrvSummaries[].feedbackPhrase` | 30/30 |
| `hrvSummaries[].lastNight5MinHigh` | 24/30 |
| `hrvSummaries[].lastNightAvg` | 24/30 |
| `hrvSummaries[].status` | 30/30 |
| `hrvSummaries[].weeklyAvg` | 30/30 |
| `userProfilePk` | 1/1 |

### profile-settings (39 trường)

| Đường dẫn | owner |
|---|---|
| `availableTrainingDays` | 0/1 |
| `dateFormat.displayFormat` | 1/1 |
| `dateFormat.formatId` | 1/1 |
| `dateFormat.formatKey` | 1/1 |
| `dateFormat.groupingUsed` | 1/1 |
| `dateFormat.maxFraction` | 1/1 |
| `dateFormat.minFraction` | 1/1 |
| `displayName` | 1/1 |
| `firstDayOfWeek.dayId` | 1/1 |
| `firstDayOfWeek.dayName` | 1/1 |
| `firstDayOfWeek.isPossibleFirstDay` | 1/1 |
| `firstDayOfWeek.sortOrder` | 1/1 |
| `golfDistanceUnit` | 1/1 |
| `golfElevationUnit` | 0/1 |
| `golfSpeedUnit` | 0/1 |
| `heartRateFormat.displayFormat` | 0/1 |
| `heartRateFormat.formatId` | 1/1 |
| `heartRateFormat.formatKey` | 1/1 |
| `heartRateFormat.groupingUsed` | 1/1 |
| `heartRateFormat.maxFraction` | 1/1 |
| `heartRateFormat.minFraction` | 1/1 |
| `hydrationMeasurementUnit` | 1/1 |
| `measurementSystem` | 1/1 |
| `numberFormat` | 1/1 |
| `powerFormat.displayFormat` | 0/1 |
| `powerFormat.formatId` | 1/1 |
| `powerFormat.formatKey` | 1/1 |
| `powerFormat.groupingUsed` | 1/1 |
| `powerFormat.maxFraction` | 1/1 |
| `powerFormat.minFraction` | 1/1 |
| `preferredLocale` | 1/1 |
| `preferredLongTrainingDays` | 0/1 |
| `timeFormat.displayFormat` | 1/1 |
| `timeFormat.formatId` | 1/1 |
| `timeFormat.formatKey` | 1/1 |
| `timeFormat.groupingUsed` | 1/1 |
| `timeFormat.maxFraction` | 1/1 |
| `timeFormat.minFraction` | 1/1 |
| `timeZone` | 1/1 |

### sleep-daily (110 trường)

| Đường dẫn | owner |
|---|---|
| `ageGroup` | 24/24 |
| `autoSleepEndTimestampGMT` | 0/30 |
| `autoSleepStartTimestampGMT` | 0/30 |
| `averageRespirationValue` | 24/24 |
| `averageSpO2HRSleep` | 20/20 |
| `averageSpO2Value` | 20/20 |
| `avgHeartRate` | 24/24 |
| `avgSleepStress` | 24/24 |
| `awakeCount` | 24/24 |
| `awakeSleepSeconds` | 24/30 |
| `calendarDate` | 24/30 |
| `deepSleepSeconds` | 24/30 |
| `deviceRemCapable` | 30/30 |
| `highestRespirationValue` | 24/24 |
| `highestSpO2Value` | 20/20 |
| `id` | 24/30 |
| `lightSleepSeconds` | 24/30 |
| `lowestRespirationValue` | 24/24 |
| `lowestSpO2Value` | 20/20 |
| `napTimeSeconds` | 26/30 |
| `nextSleepNeed.actual` | 30/30 |
| `nextSleepNeed.baseline` | 30/30 |
| `nextSleepNeed.calendarDate` | 30/30 |
| `nextSleepNeed.deviceId` | 30/30 |
| `nextSleepNeed.displayedForTheDay` | 30/30 |
| `nextSleepNeed.feedback` | 30/30 |
| `nextSleepNeed.hrvAdjustment` | 30/30 |
| `nextSleepNeed.napAdjustment` | 30/30 |
| `nextSleepNeed.preferredActivityTracker` | 30/30 |
| `nextSleepNeed.recommendedBedtimeEndMins` | 30/30 |
| `nextSleepNeed.recommendedBedtimeStartMins` | 30/30 |
| `nextSleepNeed.sleepHistoryAdjustment` | 30/30 |
| `nextSleepNeed.timestampGmt` | 30/30 |
| `nextSleepNeed.trainingFeedback` | 30/30 |
| `nextSleepNeed.userProfilePk` | 30/30 |
| `remSleepSeconds` | 24/30 |
| `retro` | 30/30 |
| `sleepAlignment.calendarDate` | 30/30 |
| `sleepAlignment.deviceId` | 30/30 |
| `sleepAlignment.isPreferredActivityTracker` | 30/30 |
| `sleepAlignment.lastSleepMidpointMins` | 24/30 |
| `sleepAlignment.optimalSleepWindowEndMins` | 30/30 |
| `sleepAlignment.optimalSleepWindowMidpointMins` | 30/30 |
| `sleepAlignment.optimalSleepWindowStartMins` | 30/30 |
| `sleepAlignment.sleepNeedBaselineMins` | 30/30 |
| `sleepAlignment.status` | 30/30 |
| `sleepAlignment.userId` | 30/30 |
| `sleepEndTimestampGMT` | 24/30 |
| `sleepEndTimestampLocal` | 24/30 |
| `sleepFromDevice` | 24/24 |
| `sleepNeed.actual` | 30/30 |
| `sleepNeed.baseline` | 30/30 |
| `sleepNeed.calendarDate` | 30/30 |
| `sleepNeed.deviceId` | 30/30 |
| `sleepNeed.displayedForTheDay` | 30/30 |
| `sleepNeed.feedback` | 30/30 |
| `sleepNeed.hrvAdjustment` | 30/30 |
| `sleepNeed.napAdjustment` | 30/30 |
| `sleepNeed.preferredActivityTracker` | 30/30 |
| `sleepNeed.recommendedBedtimeEndMins` | 30/30 |
| `sleepNeed.recommendedBedtimeStartMins` | 30/30 |
| `sleepNeed.sleepHistoryAdjustment` | 30/30 |
| `sleepNeed.timestampGmt` | 30/30 |
| `sleepNeed.trainingFeedback` | 30/30 |
| `sleepNeed.userProfilePk` | 30/30 |
| `sleepQualityTypePK` | 0/30 |
| `sleepResultTypePK` | 0/30 |
| `sleepScoreFeedback` | 24/24 |
| `sleepScoreInsight` | 24/24 |
| `sleepScorePersonalizedInsight` | 24/24 |
| `sleepScores.awakeCount.optimalEnd` | 24/24 |
| `sleepScores.awakeCount.optimalStart` | 24/24 |
| `sleepScores.awakeCount.qualifierKey` | 24/24 |
| `sleepScores.deepPercentage.idealEndInSeconds` | 24/24 |
| `sleepScores.deepPercentage.idealStartInSeconds` | 24/24 |
| `sleepScores.deepPercentage.optimalEnd` | 24/24 |
| `sleepScores.deepPercentage.optimalStart` | 24/24 |
| `sleepScores.deepPercentage.qualifierKey` | 24/24 |
| `sleepScores.deepPercentage.value` | 24/24 |
| `sleepScores.lightPercentage.idealEndInSeconds` | 24/24 |
| `sleepScores.lightPercentage.idealStartInSeconds` | 24/24 |
| `sleepScores.lightPercentage.optimalEnd` | 24/24 |
| `sleepScores.lightPercentage.optimalStart` | 24/24 |
| `sleepScores.lightPercentage.qualifierKey` | 24/24 |
| `sleepScores.lightPercentage.value` | 24/24 |
| `sleepScores.overall.qualifierKey` | 24/24 |
| `sleepScores.overall.value` | 24/24 |
| `sleepScores.remPercentage.idealEndInSeconds` | 24/24 |
| `sleepScores.remPercentage.idealStartInSeconds` | 24/24 |
| `sleepScores.remPercentage.optimalEnd` | 24/24 |
| `sleepScores.remPercentage.optimalStart` | 24/24 |
| `sleepScores.remPercentage.qualifierKey` | 24/24 |
| `sleepScores.remPercentage.value` | 24/24 |
| `sleepScores.restlessness.optimalEnd` | 24/24 |
| `sleepScores.restlessness.optimalStart` | 24/24 |
| `sleepScores.restlessness.qualifierKey` | 24/24 |
| `sleepScores.stress.optimalEnd` | 24/24 |
| `sleepScores.stress.optimalStart` | 24/24 |
| `sleepScores.stress.qualifierKey` | 24/24 |
| `sleepScores.totalDuration.optimalEnd` | 24/24 |
| `sleepScores.totalDuration.optimalStart` | 24/24 |
| `sleepScores.totalDuration.qualifierKey` | 24/24 |
| `sleepStartTimestampGMT` | 24/30 |
| `sleepStartTimestampLocal` | 24/30 |
| `sleepTimeSeconds` | 24/30 |
| `sleepVersion` | 24/24 |
| `sleepWindowConfirmationType` | 24/30 |
| `sleepWindowConfirmed` | 24/30 |
| `unmeasurableSleepSeconds` | 24/30 |
| `userProfilePK` | 24/30 |

### sleep-summaries (123 trường)

| Đường dẫn | owner |
|---|---|
| `[].ageGroup` | 24/24 |
| `[].autoSleepEndTimestampGMT` | 0/30 |
| `[].autoSleepStartTimestampGMT` | 0/30 |
| `[].averageRespirationValue` | 24/24 |
| `[].averageSpO2HRSleep` | 20/20 |
| `[].averageSpO2Value` | 20/20 |
| `[].avgHeartRate` | 24/24 |
| `[].avgSleepStress` | 24/24 |
| `[].awakeCount` | 24/24 |
| `[].awakeSleepSeconds` | 24/30 |
| `[].breathingDisruptionSeverity` | 20/20 |
| `[].calendarDate` | 24/30 |
| `[].dailyNapDTOS[].calendarDate` | 11/11 |
| `[].dailyNapDTOS[].createTimestampGMT` | 0/11 |
| `[].dailyNapDTOS[].deviceId` | 11/11 |
| `[].dailyNapDTOS[].napEndTimeOffset` | 11/11 |
| `[].dailyNapDTOS[].napEndTimestampGMT` | 11/11 |
| `[].dailyNapDTOS[].napFeedback` | 11/11 |
| `[].dailyNapDTOS[].napSource` | 11/11 |
| `[].dailyNapDTOS[].napStartTimeOffset` | 11/11 |
| `[].dailyNapDTOS[].napStartTimestampGMT` | 11/11 |
| `[].dailyNapDTOS[].napTimeSec` | 11/11 |
| `[].dailyNapDTOS[].updateTimestampGMT` | 0/11 |
| `[].dailyNapDTOS[].userProfilePK` | 11/11 |
| `[].deepSleepSeconds` | 24/30 |
| `[].deviceRemCapable` | 30/30 |
| `[].highestRespirationValue` | 24/24 |
| `[].highestSpO2Value` | 20/20 |
| `[].id` | 24/30 |
| `[].lightSleepSeconds` | 24/30 |
| `[].lowestRespirationValue` | 24/24 |
| `[].lowestSpO2Value` | 20/20 |
| `[].napTimeSeconds` | 26/30 |
| `[].nextSleepNeed.actual` | 30/30 |
| `[].nextSleepNeed.baseline` | 30/30 |
| `[].nextSleepNeed.calendarDate` | 30/30 |
| `[].nextSleepNeed.deviceId` | 30/30 |
| `[].nextSleepNeed.displayedForTheDay` | 30/30 |
| `[].nextSleepNeed.feedback` | 30/30 |
| `[].nextSleepNeed.hrvAdjustment` | 30/30 |
| `[].nextSleepNeed.napAdjustment` | 30/30 |
| `[].nextSleepNeed.preferredActivityTracker` | 30/30 |
| `[].nextSleepNeed.recommendedBedtimeEndMins` | 30/30 |
| `[].nextSleepNeed.recommendedBedtimeStartMins` | 30/30 |
| `[].nextSleepNeed.sleepHistoryAdjustment` | 30/30 |
| `[].nextSleepNeed.timestampGmt` | 30/30 |
| `[].nextSleepNeed.trainingFeedback` | 30/30 |
| `[].nextSleepNeed.userProfilePk` | 30/30 |
| `[].remSleepSeconds` | 24/30 |
| `[].retro` | 30/30 |
| `[].sleepAlignment.calendarDate` | 24/24 |
| `[].sleepAlignment.deviceId` | 24/24 |
| `[].sleepAlignment.isPreferredActivityTracker` | 24/24 |
| `[].sleepAlignment.lastSleepMidpointMins` | 24/24 |
| `[].sleepAlignment.optimalSleepWindowEndMins` | 24/24 |
| `[].sleepAlignment.optimalSleepWindowMidpointMins` | 24/24 |
| `[].sleepAlignment.optimalSleepWindowStartMins` | 24/24 |
| `[].sleepAlignment.sleepNeedBaselineMins` | 24/24 |
| `[].sleepAlignment.status` | 24/24 |
| `[].sleepAlignment.userId` | 24/24 |
| `[].sleepEndTimestampGMT` | 24/30 |
| `[].sleepEndTimestampLocal` | 24/30 |
| `[].sleepFromDevice` | 24/24 |
| `[].sleepNeed.actual` | 30/30 |
| `[].sleepNeed.baseline` | 30/30 |
| `[].sleepNeed.calendarDate` | 30/30 |
| `[].sleepNeed.deviceId` | 30/30 |
| `[].sleepNeed.displayedForTheDay` | 30/30 |
| `[].sleepNeed.feedback` | 30/30 |
| `[].sleepNeed.hrvAdjustment` | 30/30 |
| `[].sleepNeed.napAdjustment` | 30/30 |
| `[].sleepNeed.preferredActivityTracker` | 30/30 |
| `[].sleepNeed.recommendedBedtimeEndMins` | 30/30 |
| `[].sleepNeed.recommendedBedtimeStartMins` | 30/30 |
| `[].sleepNeed.sleepHistoryAdjustment` | 30/30 |
| `[].sleepNeed.timestampGmt` | 30/30 |
| `[].sleepNeed.trainingFeedback` | 30/30 |
| `[].sleepNeed.userProfilePk` | 30/30 |
| `[].sleepQualityTypePK` | 0/30 |
| `[].sleepResultTypePK` | 0/30 |
| `[].sleepScoreFeedback` | 24/24 |
| `[].sleepScoreInsight` | 24/24 |
| `[].sleepScorePersonalizedInsight` | 24/24 |
| `[].sleepScores.awakeCount.optimalEnd` | 24/24 |
| `[].sleepScores.awakeCount.optimalStart` | 24/24 |
| `[].sleepScores.awakeCount.qualifierKey` | 24/24 |
| `[].sleepScores.deepPercentage.idealEndInSeconds` | 24/24 |
| `[].sleepScores.deepPercentage.idealStartInSeconds` | 24/24 |
| `[].sleepScores.deepPercentage.optimalEnd` | 24/24 |
| `[].sleepScores.deepPercentage.optimalStart` | 24/24 |
| `[].sleepScores.deepPercentage.qualifierKey` | 24/24 |
| `[].sleepScores.deepPercentage.value` | 24/24 |
| `[].sleepScores.lightPercentage.idealEndInSeconds` | 24/24 |
| `[].sleepScores.lightPercentage.idealStartInSeconds` | 24/24 |
| `[].sleepScores.lightPercentage.optimalEnd` | 24/24 |
| `[].sleepScores.lightPercentage.optimalStart` | 24/24 |
| `[].sleepScores.lightPercentage.qualifierKey` | 24/24 |
| `[].sleepScores.lightPercentage.value` | 24/24 |
| `[].sleepScores.overall.qualifierKey` | 24/24 |
| `[].sleepScores.overall.value` | 24/24 |
| `[].sleepScores.remPercentage.idealEndInSeconds` | 24/24 |
| `[].sleepScores.remPercentage.idealStartInSeconds` | 24/24 |
| `[].sleepScores.remPercentage.optimalEnd` | 24/24 |
| `[].sleepScores.remPercentage.optimalStart` | 24/24 |
| `[].sleepScores.remPercentage.qualifierKey` | 24/24 |
| `[].sleepScores.remPercentage.value` | 24/24 |
| `[].sleepScores.restlessness.optimalEnd` | 24/24 |
| `[].sleepScores.restlessness.optimalStart` | 24/24 |
| `[].sleepScores.restlessness.qualifierKey` | 24/24 |
| `[].sleepScores.stress.optimalEnd` | 24/24 |
| `[].sleepScores.stress.optimalStart` | 24/24 |
| `[].sleepScores.stress.qualifierKey` | 24/24 |
| `[].sleepScores.totalDuration.optimalEnd` | 24/24 |
| `[].sleepScores.totalDuration.optimalStart` | 24/24 |
| `[].sleepScores.totalDuration.qualifierKey` | 24/24 |
| `[].sleepStartTimestampGMT` | 24/30 |
| `[].sleepStartTimestampLocal` | 24/30 |
| `[].sleepTimeSeconds` | 24/30 |
| `[].sleepVersion` | 24/24 |
| `[].sleepWindowConfirmationType` | 24/30 |
| `[].sleepWindowConfirmed` | 24/30 |
| `[].unmeasurableSleepSeconds` | 24/30 |
| `[].userProfilePK` | 24/30 |

### spo2-daily (32 trường)

| Đường dẫn | owner |
|---|---|
| `averageSpO2` | 28/30 |
| `avgSleepSpO2` | 20/30 |
| `avgTomorrowSleepSpO2` | 19/30 |
| `calendarDate` | 30/30 |
| `endTimestampGMT` | 30/30 |
| `endTimestampLocal` | 30/30 |
| `lastSevenDaysAvgSpO2` | 30/30 |
| `latestSpO2` | 28/30 |
| `latestSpO2TimestampGMT` | 28/30 |
| `latestSpO2TimestampLocal` | 28/30 |
| `lowestSpO2` | 28/30 |
| `monitoringEnvironmentValuesDescriptorList[].monEnvValueDescIndex` | 60/60 |
| `monitoringEnvironmentValuesDescriptorList[].monEnvValueDescKey` | 60/60 |
| `monitoringEnvironmentValues[][]` | 14250/14250 |
| `sleepEndTimestampGMT` | 24/30 |
| `sleepEndTimestampLocal` | 24/30 |
| `sleepStartTimestampGMT` | 24/30 |
| `sleepStartTimestampLocal` | 24/30 |
| `spO2HourlyAveragesDescriptorList[].spo2ValueDescIndex` | 90/90 |
| `spO2HourlyAveragesDescriptorList[].spo2ValueDescKey` | 90/90 |
| `spO2HourlyAverages[][]` | 1593/2139 |
| `spO2SingleValues` | 0/30 |
| `spO2SingleValuesDescriptorList` | 0/2 |
| `spO2SingleValuesDescriptorList[].spo2ValueDescriptorIndex` | 84/84 |
| `spO2SingleValuesDescriptorList[].spo2ValueDescriptorKey` | 84/84 |
| `startTimestampGMT` | 30/30 |
| `startTimestampLocal` | 30/30 |
| `tomorrowSleepEndTimestampGMT` | 23/30 |
| `tomorrowSleepEndTimestampLocal` | 23/30 |
| `tomorrowSleepStartTimestampGMT` | 23/30 |
| `tomorrowSleepStartTimestampLocal` | 23/30 |
| `userProfilePK` | 30/30 |

### vo2max (6 trường)

| Đường dẫn | owner |
|---|---|
| `[].cycling` | 0/4 |
| `[].generic.calendarDate` | 4/4 |
| `[].generic.sport` | 4/4 |
| `[].generic.subSport` | 4/4 |
| `[].generic.vo2MaxPreciseValue` | 4/4 |
| `[].generic.vo2MaxValue` | 4/4 |

### weight (13 trường)

| Đường dẫn | owner |
|---|---|
| `nextDateWeight` | 0/1 |
| `previousDateWeight` | 0/1 |
| `totalAverage.bmi` | 0/1 |
| `totalAverage.bodyFat` | 0/1 |
| `totalAverage.bodyWater` | 0/1 |
| `totalAverage.boneMass` | 0/1 |
| `totalAverage.from` | 1/1 |
| `totalAverage.metabolicAge` | 0/1 |
| `totalAverage.muscleMass` | 0/1 |
| `totalAverage.physiqueRating` | 0/1 |
| `totalAverage.until` | 1/1 |
| `totalAverage.visceralFat` | 0/1 |
| `totalAverage.weight` | 0/1 |

### weight-goals (1 trường)

| Đường dẫn | owner |
|---|---|
| `userGoalRanges` | 0/1 |

