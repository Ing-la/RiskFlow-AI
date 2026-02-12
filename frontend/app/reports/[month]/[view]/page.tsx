import { ReportView } from '@/components/ReportView';

export default function ReportViewPage({
  params,
}: {
  params: { month: string; view: string };
}) {
  return <ReportView month={params.month} view={decodeURIComponent(params.view)} />;
}
