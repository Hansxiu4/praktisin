import { Crumb } from './Crumb';

export function InfoPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div id="v-info">
      <div className="ph wrap">
        <Crumb items={[['Beranda', '/'], [title]]} />
        <h1>{title}</h1>
      </div>
      <div className="wrap"><div className="prose">{children}</div></div>
    </div>
  );
}
