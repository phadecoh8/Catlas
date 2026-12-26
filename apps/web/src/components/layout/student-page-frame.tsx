type StudentPageRoute =
  | 'home'
  | 'search'
  | 'classroom'
  | 'map'
  | 'settings'
  | 'catline';

export function StudentPageFrame({
  children,
  route,
}: {
  children: React.ReactNode;
  route: StudentPageRoute;
}) {
  return (
    <div className={`student-page-frame page-${route}`}>
      <div className="student-page-main">{children}</div>
    </div>
  );
}
