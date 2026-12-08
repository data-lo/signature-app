import { NAV_GROUPS } from '@/app/_components/AppSidebar';
import { DASHBOARD_PAGES } from './page-headings';

describe('encabezados de las páginas del dashboard', () => {
  it.each(Object.entries(DASHBOARD_PAGES))(
    '%s tiene título y una descripción breve',
    (_key, page) => {
      expect(page.title.trim()).not.toBe('');
      expect(page.description.trim()).not.toBe('');
      // Breve: una o dos frases, no un párrafo.
      expect(page.description.length).toBeLessThanOrEqual(160);
    },
  );

  /**
   * El título de cada pantalla y su entrada del menú lateral dicen lo mismo: antes Administrar
   * miembros se titulaba "Miembros".
   */
  it('cada entrada del menú lateral se llama igual que el título de su pantalla', () => {
    const titles = new Set<string>(
      Object.values(DASHBOARD_PAGES).map((page) => page.title),
    );
    const sidebarLabels = NAV_GROUPS.flatMap((group) =>
      group.items.map((item) => item.label),
    );

    expect(sidebarLabels.length).toBeGreaterThan(0);
    for (const label of sidebarLabels) {
      expect(titles).toContain(label);
    }
  });
});
