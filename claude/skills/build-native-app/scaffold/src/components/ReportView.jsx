import React, { useState } from 'react';
import { Alert, Group, Stack, Text } from '@mantine/core';
import { useMutation } from '@tanstack/react-query';
import { runReport, downloadReportFile, reportProblem } from '../pivotly/api/reports';
import { getVariable } from '../pivotly/api/variables';
import { isPreview } from '../pivotly/bridge';
import { saveBlob } from '../pivotly/api/attachments';
import { GatedButton } from './GatedButton';
import { buttonIcon } from './ButtonIcon';

// A published report's HTML preview and its PDF download (native-apps reference §10.21, §10.9).
//   previewSlug  an `html` report with output `html`: its htmlContent is shown in a sandboxed frame (no
//                scripts, no access to the app), never inserted into the app's own page
//   pdfSlug      the same template as an `html` report with output `pdf`: each download runs it, which
//                stores a new file in "Report Outputs", then downloads that file
//   parameters   the report parameters, sent as they are; pass {{userId}}-style values explicitly
//   runAsVariable  only for a report the design gate gave Run As (F30, D-248): the slug of the Pivotly variable
//                (<app_slug>-run-as-<name>) holding the service account's id, read at each run with getVariable
//                and sent as run_as_id, so everyone who runs it sees what the account sees. Unreadable, or not a
//                UUID: the run fails, never falls back to the user.
//   allowed      false when checkMyPermission('report.execute') returns false: both buttons are shown
//                disabled with the permission message, never hidden (GatedButton, D-100); default true
// Each button is one run (a start: never repeated automatically). Either slug may be omitted.
const today = () => new Date().toISOString().slice(0, 10);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function problemText(error, action) {
  const p = reportProblem(error);
  switch (p.kind) {
    case 'no-permission':
      return action === 'download'
        ? 'You do not have permission to run this report or to download report files. Ask a Pivotly administrator for report.execute and folder.download.'
        : 'You do not have permission to run this report. Ask a Pivotly administrator for report.execute.';
    case 'no-folder-access':
      return 'The PDF was created, but you cannot open the shared Report Outputs folder. Ask a Pivotly administrator to give you read access to it.';
    case 'parameters':
      return 'Check the report inputs: ' + p.errors.map((e) => `${e.parameter}: ${e.message}`).join('; ');
    case 'not-published':
      return 'This report is not published yet.';
    case 'run-as':
      return `This report runs as a service account that refused the run (${p.code}). Ask a Pivotly administrator to check the account and your delegation to it.`;
    default:
      return p.message;
  }
}

export function ReportView({ title = 'Report', previewSlug, pdfSlug, parameters = {}, runAsVariable, fileName, height = 600, allowed = true }) {
  const [html, setHtml] = useState(null);
  // With runAsVariable the run is made as that account or not at all, never as the user (D-248).
  const body = async () => {
    if (runAsVariable === undefined || isPreview()) return { parameters };
    const id = String(await getVariable(runAsVariable).catch((e) => { if (e?.status === 403 || e?.status === 404) return ''; throw e; })).trim();
    if (!UUID.test(id)) throw new Error(`This report runs as a service account, but its id could not be read from the Pivotly variable ${runAsVariable} (missing, inactive or not an id, or you lack variable.view). Ask a Pivotly administrator to check it.`);
    return { parameters, run_as_id: id };
  };
  const [warnings, setWarnings] = useState([]);

  const preview = useMutation({
    mutationFn: async () => {
      const run = await runReport(previewSlug, await body());
      if (typeof run.htmlContent !== 'string') throw new Error(`"${previewSlug}" is not an HTML report with html output, so it has no preview.`);
      return run;
    },
    onSuccess: (run) => { setHtml(run.htmlContent); setWarnings(run.warnings || []); },
  });

  const download = useMutation({
    mutationFn: async () => {
      const run = await runReport(pdfSlug, await body());
      if (run.outputFormat !== 'pdf' || !run.downloadUrl) throw new Error(`"${pdfSlug}" is not a report with pdf output.`);
      const blob = await downloadReportFile(run.downloadUrl, { title });
      saveBlob(blob, `${fileName || pdfSlug}-${today()}.pdf`);
      return run;
    },
  });

  return (
    <Stack gap="sm">
      <Group gap="sm">
        {previewSlug && <GatedButton allowed={allowed} variant="light" leftSection={buttonIcon('preview')} onClick={() => preview.mutate()} loading={preview.isPending}>Preview</GatedButton>}
        {pdfSlug && <GatedButton allowed={allowed} variant="default" leftSection={buttonIcon('download')} onClick={() => download.mutate()} loading={download.isPending}>Download PDF</GatedButton>}
      </Group>
      {preview.isError && <Alert color="red" title="The preview did not run">{problemText(preview.error, 'preview')}</Alert>}
      {download.isError && <Alert color="red" title="The PDF was not downloaded">{problemText(download.error, 'download')}</Alert>}
      {warnings.map((w) => <Text key={w.sourceKey || w.message} size="sm" c="dimmed">{w.message}</Text>)}
      {html !== null && (
        <iframe
          title={title}
          sandbox=""
          srcDoc={html}
          style={{ width: '100%', height, border: '1px solid var(--mantine-color-default-border)', borderRadius: 'var(--mantine-radius-sm)', background: '#fff' }}
        />
      )}
    </Stack>
  );
}
