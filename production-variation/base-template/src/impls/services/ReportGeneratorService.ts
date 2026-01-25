import PDFDocument from 'pdfkit';
import * as fs from 'fs';
import * as path from 'path';
import { IReportGeneratorService } from '../../interfaces/IReportGeneratorService.js';
import { ReportData } from '../../models/UserActivityModels.js';
import { ILoggable } from '../../interfaces/ILoggable.js';
import { Logger } from '../common/Logger.js';
import { Config } from '../common/Config.js';

export class ReportGeneratorService implements IReportGeneratorService, ILoggable {
  private readonly REPORTS_DIR: string;

  constructor() {
    this.REPORTS_DIR = path.join(Config.getRootPath(), '../reports');

    if (!fs.existsSync(this.REPORTS_DIR)) {
      fs.mkdirSync(this.REPORTS_DIR, { recursive: true });
    }

    Logger.debug(this.getClassName(), 'ReportGeneratorService initialized', this.REPORTS_DIR);
  }

  getClassName(): string {
    return this.constructor.name;
  }

  async generatePDF(reportData: ReportData): Promise<string> {
    Logger.debug(this.getClassName(), 'Generating PDF report [userId]', reportData.userId);

    const timestamp = Date.now();
    const fileName = `activity-report-user${reportData.userId}-${timestamp}.pdf`;
    const filePath = path.join(this.REPORTS_DIR, fileName);

    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const stream = fs.createWriteStream(filePath);

        doc.pipe(stream);

        this.renderReportContent(doc, reportData);

        doc.end();

        stream.on('finish', () => {
          Logger.debug(this.getClassName(), 'PDF generation complete [filePath]', filePath);
          resolve(filePath);
        });

        stream.on('error', (error) => {
          Logger.error(this.getClassName(), 'PDF stream error', error);
          reject(error);
        });
      } catch (error) {
        Logger.error(this.getClassName(), 'PDF generation failed', error as Error);
        reject(error);
      }
    });
  }

  private renderReportContent(doc: typeof PDFDocument.prototype, reportData: ReportData): void {
    doc.fontSize(24).font('Helvetica-Bold').text('Activity Report', { align: 'center' });
    doc.moveDown(2);

    doc.fontSize(12).font('Helvetica');
    doc.text(`User ID: ${reportData.userId}`);
    doc.text(`Period: ${reportData.startDate} to ${reportData.endDate}`);
    doc.text(`Generated: ${new Date().toLocaleString()}`);
    doc.moveDown(2);

    doc.fontSize(16).font('Helvetica-Bold').text('Summary');
    doc.moveDown(1);
    doc.fontSize(12).font('Helvetica');
    doc.text(`Total Activities: ${reportData.totalActivities}`);
    doc.moveDown(1);

    doc.fontSize(16).font('Helvetica-Bold').text('Activity Breakdown');
    doc.moveDown(1);
    doc.fontSize(12).font('Helvetica');

    reportData.activityCounts.forEach((activity) => {
      const percentage = ((activity.count / reportData.totalActivities) * 100).toFixed(1);
      doc.text(`• ${activity.activity_name}: ${activity.count} (${percentage}%)`);
    });
  }
}
