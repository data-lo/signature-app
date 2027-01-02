import CardPageContainer from '@/app/dashboard/_components/CardPageContainer';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import PersonalDocumentsView from './_components/PersonalDocumentsView';

export default function PersonalDocumentsPage() {
  return (
    <PageContainer>
      <CardPageContainer className="flex flex-col gap-6">
      <PageHeader {...DASHBOARD_PAGES.personalInformation} />
      <PersonalDocumentsView />
      </CardPageContainer>
    </PageContainer>
  );
}
