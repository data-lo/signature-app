import SettingsPageContainer from '@/app/dashboard/_components/SettingsPageContainer';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import PersonalDocumentsView from './_components/PersonalDocumentsView';

export default function PersonalDocumentsPage() {
  return (
    <PageContainer>
      <SettingsPageContainer>
        <PageHeader {...DASHBOARD_PAGES.personalInformation} />
        <PersonalDocumentsView />
      </SettingsPageContainer>
    </PageContainer>
  );
}
