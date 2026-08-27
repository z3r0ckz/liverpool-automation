import { TestInfo } from '@playwright/test';
import { DiscrepancyReport } from '../types/product';

/**
 * Logs discrepancies both to the console (visible in CI logs) and attaches
 * a JSON artifact to the test so it shows up inside the Playwright HTML
 * report — reviewers shouldn't have to dig through raw console output.
 */
export async function logDiscrepancies(
  report: DiscrepancyReport,
  testInfo: TestInfo
): Promise<void> {
  if (report.uiOnlyOrMismatched.length === 0) {
    console.log('✅ No discrepancies found between UI and intercepted API response.');
    return;
  }

  console.warn(`⚠️  ${report.uiOnlyOrMismatched.length} discrepancy(ies) found:`);
  for (const d of report.uiOnlyOrMismatched) {
    console.warn(
      `  - UI product "${d.ui.name}" ($${d.ui.price}) — ${d.reason}` +
      (d.closestApiMatch ? ` [closest API match: "${d.closestApiMatch.name}" ($${d.closestApiMatch.price})]` : '')
    );
  }

  await testInfo.attach('ui-vs-api-discrepancies.json', {
    body: JSON.stringify(report, null, 2),
    contentType: 'application/json',
  });
}
