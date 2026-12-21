-- One row per manuscript. `published` says its licence is settled: only then can
-- a visitor read it without signing in, and only then does the export carry it.
CREATE TABLE sources (
  id        TEXT PRIMARY KEY,
  course    TEXT NOT NULL,
  title     TEXT NOT NULL,
  author    TEXT NOT NULL,
  url       TEXT NOT NULL,
  licence   TEXT,
  published INTEGER NOT NULL DEFAULT 0,
  position  INTEGER NOT NULL
) WITHOUT ROWID;

INSERT INTO sources (id, course, title, author, url, licence, published, position) VALUES
  ('landi-01', 'Física Estadística', 'Variables aleatorias discretas', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 1),
  ('landi-02', 'Física Estadística', 'Variables aleatorias continuas', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 2),
  ('landi-03', 'Física Estadística', 'Función característica y sumas de variables aleatorias', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 3),
  ('landi-04', 'Física Estadística', 'Distribuciones multivariadas', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 4),
  ('landi-05', 'Física Estadística', 'Cadenas de Markov', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 5),
  ('landi-06', 'Física Estadística', 'Formalismo de Gibbs', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 6),
  ('landi-07', 'Física Estadística', 'Formalismo de Gibbs para sistemas cuánticos', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 7),
  ('landi-08', 'Física Estadística', 'Las leyes de la termodinámica', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 8),
  ('landi-08a', 'Física Estadística', 'Entropía y flujo de calor', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 9),
  ('landi-09', 'Física Estadística', 'El gas ideal con niveles cuánticos', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 10),
  ('landi-10', 'Física Estadística', 'El ensamble microcanónico', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 11),
  ('landi-11', 'Física Estadística', 'Fotones y fonones', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 12),
  ('landi-12', 'Física Estadística', 'Ferromagnetismo y modelo de Ising', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 13),
  ('landi-13', 'Física Estadística', 'Gases cuánticos y ensamble gran canónico', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 14),
  ('landi-14', 'Física Estadística', 'Gases de Fermi', 'Gabriel Landi', 'https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html', 'Apache 2.0', 1, 15);

-- `proposal` is a different text a reviewer sent for a checked chunk. It waits
-- there until enough people settle it (submit in src/review.ts).
ALTER TABLE chunks ADD COLUMN proposal TEXT;

-- Size of the scan in pixels, so a page reserves its space before it loads.
ALTER TABLE chunks ADD COLUMN width INTEGER;
ALTER TABLE chunks ADD COLUMN height INTEGER;
