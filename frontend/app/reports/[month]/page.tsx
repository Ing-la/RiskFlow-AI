import { ReportView } from '@/components/ReportView';

export default function ReportPage({ params }: { params: { month: string } }) {
  return <ReportView month={params.month} />;
}
