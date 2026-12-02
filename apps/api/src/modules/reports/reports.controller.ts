import {
  Controller,
  Get,
  Query,
  Res,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/enums/user-role.enum';
import { ReportsService, type ReportPeriod } from './reports.service';

@Controller('admin/reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('summary')
  getSummary() {
    return this.reportsService.getSummary();
  }

  @Get('revenue')
  getRevenue(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('group') group?: ReportPeriod,
    @Query('period') period?: ReportPeriod,
    @Query('date') date?: string,
    @Query('week') week?: string,
    @Query('month') month?: string,
  ) {
    const resolvedPeriod: ReportPeriod = period || group || 'day';
    return this.reportsService.getRevenue(
      from,
      to,
      resolvedPeriod,
      date,
      week,
      month,
    );
  }

  @Get('export')
  async exportAdminExcel(
    @Res() res: Response,
    @Query('period') period: ReportPeriod = 'week',
    @Query('date') date?: string,
    @Query('week') week?: string,
    @Query('month') month?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const { workbook, filename } = await this.reportsService.buildExcelReport({
      period,
      date,
      week,
      month,
      from,
      to,
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

    await workbook.xlsx.write(res);
    res.end();
  }

  @Get('top-dishes')
  getTopDishes(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('period') period?: ReportPeriod,
    @Query('date') date?: string,
    @Query('week') week?: string,
    @Query('month') month?: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit = 10,
  ) {
    if (!from && !to && (period === 'week' || date || week || month)) {
      const win = this.reportsService.resolvePeriodWindow({
        period: period || 'week',
        date,
        week,
        month,
      });
      return this.reportsService.getTopDishes(win.fromStr, win.toStr, limit);
    }
    return this.reportsService.getTopDishes(from, to, limit);
  }

  @Get('orders-by-fulfillment')
  getOrdersByFulfillment(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('period') period?: ReportPeriod,
    @Query('date') date?: string,
    @Query('week') week?: string,
    @Query('month') month?: string,
  ) {
    if (!from && !to && (period === 'week' || date || week || month)) {
      const win = this.reportsService.resolvePeriodWindow({
        period: period || 'week',
        date,
        week,
        month,
      });
      return this.reportsService.getOrdersByFulfillment(win.fromStr, win.toStr);
    }
    return this.reportsService.getOrdersByFulfillment(from, to);
  }

  @Get('loyalty')
  getLoyaltyReport() {
    return this.reportsService.getLoyaltyReport();
  }

  @Get('invoices')
  getInvoices(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit = 20,
  ) {
    return this.reportsService.getInvoices(from, to, page, limit);
  }
}

/**
 * Alias route: GET /api/reports/export?period=week|month&date=...
 */
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ReportsExportAliasController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('export')
  async exportExcel(
    @Res() res: Response,
    @Query('period') period: ReportPeriod = 'week',
    @Query('date') date?: string,
    @Query('week') week?: string,
    @Query('month') month?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const { workbook, filename } = await this.reportsService.buildExcelReport({
      period,
      date,
      week,
      month,
      from,
      to,
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

    await workbook.xlsx.write(res);
    res.end();
  }
}
