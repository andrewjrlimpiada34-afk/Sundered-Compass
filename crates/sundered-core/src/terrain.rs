/// O(1) Spatial-Grid Barycentric Ground Sampler compiled in Rust.
/// Indexes rendered low-poly terrain triangles into a uniform 2D XZ grid once on map load
/// and performs zero-allocation exact barycentric (height_y, normal_y) queries for NPCs,
/// wildlife, enemies, and Wayfarers.
#[derive(Debug, Clone)]
struct Tri {
    ax: f32,
    ay: f32,
    az: f32,
    bx: f32,
    by: f32,
    bz: f32,
    cx: f32,
    cy: f32,
    cz: f32,
    ny: f32,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct GroundSample {
    pub y: f32,
    pub normal_y: f32,
    pub hit: bool,
}

#[derive(Debug, Clone, Default)]
pub struct TerrainGrounder {
    cell_size: f32,
    min_x: f32,
    min_z: f32,
    cols: usize,
    rows: usize,
    tris: Vec<Tri>,
    cells: Vec<Vec<u32>>,
}

impl TerrainGrounder {
    pub fn from_flat_mesh(
        positions: &[f32],
        indices: &[u32],
        offset: [f32; 3],
        cell_size: f32,
    ) -> Self {
        let cell_size = cell_size.max(0.5);
        let tri_count = if !indices.is_empty() {
            indices.len() / 3
        } else {
            positions.len() / 9
        };
        if tri_count == 0 {
            return Self::default();
        }

        let mut tris = Vec::with_capacity(tri_count);
        let mut min_x = f32::INFINITY;
        let mut max_x = f32::NEG_INFINITY;
        let mut min_z = f32::INFINITY;
        let mut max_z = f32::NEG_INFINITY;

        let fetch = |idx: usize| -> (f32, f32, f32) {
            let b = idx * 3;
            (
                positions[b] + offset[0],
                positions[b + 1] + offset[1],
                positions[b + 2] + offset[2],
            )
        };

        for t in 0..tri_count {
            let (i0, i1, i2) = if !indices.is_empty() {
                (
                    indices[t * 3] as usize,
                    indices[t * 3 + 1] as usize,
                    indices[t * 3 + 2] as usize,
                )
            } else {
                (t * 3, t * 3 + 1, t * 3 + 2)
            };
            if (i0 * 3 + 2) >= positions.len()
                || (i1 * 3 + 2) >= positions.len()
                || (i2 * 3 + 2) >= positions.len()
            {
                continue;
            }
            let (ax, ay, az) = fetch(i0);
            let (bx, by, bz) = fetch(i1);
            let (cx, cy, cz) = fetch(i2);

            let e1x = bx - ax;
            let e1y = by - ay;
            let e1z = bz - az;
            let e2x = cx - ax;
            let e2y = cy - ay;
            let e2z = cz - az;
            let nx = e1y * e2z - e1z * e2y;
            let ny = e1z * e2x - e1x * e2z;
            let nz = e1x * e2y - e1y * e2x;
            let len = (nx * nx + ny * ny + nz * nz).sqrt().max(1e-6);
            let unit_ny = (ny / len).abs();

            min_x = min_x.min(ax).min(bx).min(cx);
            max_x = max_x.max(ax).max(bx).max(cx);
            min_z = min_z.min(az).min(bz).min(cz);
            max_z = max_z.max(az).max(bz).max(cz);

            tris.push(Tri {
                ax,
                ay,
                az,
                bx,
                by,
                bz,
                cx,
                cy,
                cz,
                ny: unit_ny,
            });
        }

        if tris.is_empty() {
            return Self::default();
        }

        let cols = (((max_x - min_x) / cell_size).ceil() as usize + 1).max(1);
        let rows = (((max_z - min_z) / cell_size).ceil() as usize + 1).max(1);
        let mut cells = vec![Vec::<u32>::new(); cols * rows];

        for (idx, tr) in tris.iter().enumerate() {
            let tmin_x = tr.ax.min(tr.bx).min(tr.cx);
            let tmax_x = tr.ax.max(tr.bx).max(tr.cx);
            let tmin_z = tr.az.min(tr.bz).min(tr.cz);
            let tmax_z = tr.az.max(tr.bz).max(tr.cz);

            let c0 = (((tmin_x - min_x) / cell_size).floor() as isize).clamp(0, cols as isize - 1) as usize;
            let c1 = (((tmax_x - min_x) / cell_size).floor() as isize).clamp(0, cols as isize - 1) as usize;
            let r0 = (((tmin_z - min_z) / cell_size).floor() as isize).clamp(0, rows as isize - 1) as usize;
            let r1 = (((tmax_z - min_z) / cell_size).floor() as isize).clamp(0, rows as isize - 1) as usize;

            for r in r0..=r1 {
                for c in c0..=c1 {
                    cells[r * cols + c].push(idx as u32);
                }
            }
        }

        Self {
            cell_size,
            min_x,
            min_z,
            cols,
            rows,
            tris,
            cells,
        }
    }

    pub fn triangle_count(&self) -> usize {
        self.tris.len()
    }

    #[inline]
    pub fn sample(&self, x: f32, z: f32, fallback_y: f32) -> GroundSample {
        if self.tris.is_empty() || self.cols == 0 || self.rows == 0 {
            return GroundSample {
                y: fallback_y,
                normal_y: 1.0,
                hit: false,
            };
        }
        let col = ((x - self.min_x) / self.cell_size).floor() as isize;
        let row = ((z - self.min_z) / self.cell_size).floor() as isize;
        if col < 0 || row < 0 || (col as usize) >= self.cols || (row as usize) >= self.rows {
            return GroundSample {
                y: fallback_y,
                normal_y: 1.0,
                hit: false,
            };
        }

        let bucket = &self.cells[(row as usize) * self.cols + (col as usize)];
        let mut best_y = f32::NEG_INFINITY;
        let mut best_ny = 1.0_f32;
        let mut hit = false;

        for &tri_idx in bucket {
            let t = &self.tris[tri_idx as usize];
            let denom = (t.bz - t.cz) * (t.ax - t.cx) + (t.cx - t.bx) * (t.az - t.cz);
            if denom.abs() < 1e-7 {
                continue;
            }
            let w1 = ((t.bz - t.cz) * (x - t.cx) + (t.cx - t.bx) * (z - t.cz)) / denom;
            let w2 = ((t.cz - t.az) * (x - t.cx) + (t.ax - t.cx) * (z - t.cz)) / denom;
            let w3 = 1.0 - w1 - w2;
            if w1 >= -1e-4 && w2 >= -1e-4 && w3 >= -1e-4 {
                let y = w1 * t.ay + w2 * t.by + w3 * t.cy;
                if y > best_y {
                    best_y = y;
                    best_ny = t.ny;
                    hit = true;
                }
            }
        }

        if hit {
            GroundSample {
                y: best_y,
                normal_y: best_ny,
                hit: true,
            }
        } else {
            GroundSample {
                y: fallback_y,
                normal_y: 1.0,
                hit: false,
            }
        }
    }
}
