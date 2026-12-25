const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  share:
    'M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4M8.500 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0M21.500 5a3 3 0 1 1-6 0a3 3 0 1 1 6 0M21.500 19a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  back: 'M14.500 5l-7 7l7 7',
  next: 'M9.5 5l7 7l-7 7',
};

export default function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
