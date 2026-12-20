#!/usr/bin/env python3
"""Turn a lake-floor survey into elevation tiles TerraPrint can read.

TerraPrint's elevation tiles (AWS Terrain Tiles) show lakes as a flat surface. For lakes with a
published bathymetric survey, this script cuts the survey into the same Terrarium-encoded
256-px Web Mercator PNG tiles, with alpha 0 wherever the survey has no data, and records the
lake in docs/bathy/index.json. The app splices these floor values into the elevation grid when
"Drain surveyed lakes" is on (see `Bathymetry` in docs/index.html).

Needs GDAL's Python bindings (brew install gdal). Any raster GDAL reads works: GeoTIFF, ESRI
grid, ASCII grid, in any projection. Values must be elevations in metres above sea level (if the
survey gives depths, convert first: elevation = lake surface - depth).

Example (Crater Lake, USGS DDS-72 bathy.tgz unpacked):
  python3 tools/bathy_tiles.py path/to/bathy/bathyg --id crater-lake --name "Crater Lake" \
      --surface 1882.6 --credit "USGS DDS-72, 2000 multibeam survey (Gardner, Dartnell et al.)"
"""
import argparse, json, math, os, sys
from osgeo import gdal, osr
import numpy as np

gdal.UseExceptions()
R = 6378137.0
ORIGIN = math.pi * R


def lonlat_bounds(ds):
    src = osr.SpatialReference(wkt=ds.GetProjection())
    dst = osr.SpatialReference(); dst.ImportFromEPSG(4326)
    src.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    dst.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    tr = osr.CoordinateTransformation(src, dst)
    gt = ds.GetGeoTransform(); w, h = ds.RasterXSize, ds.RasterYSize
    pts = [tr.TransformPoint(gt[0] + gt[1] * x, gt[3] + gt[5] * y)[:2]
           for x in (0, w / 2, w) for y in (0, h / 2, h)]
    return (min(p[0] for p in pts), min(p[1] for p in pts),
            max(p[0] for p in pts), max(p[1] for p in pts))


def tile_range(b, z):
    n = 2 ** z
    def tx(lon): return int((lon + 180) / 360 * n)
    def ty(lat):
        r = math.radians(lat)
        return int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n)
    return tx(b[0]), tx(b[2]), ty(b[3]), ty(b[1])


def tile_bounds_3857(z, x, y):
    size = 2 * ORIGIN / 2 ** z
    return (-ORIGIN + x * size, ORIGIN - (y + 1) * size, -ORIGIN + (x + 1) * size, ORIGIN - y * size)


def encode(v):
    """Terrarium: elevation = R*256 + G + B/256 - 32768; alpha 0 = no survey data."""
    ok = np.isfinite(v)
    e = np.where(ok, v, 0) + 32768.0
    r = np.floor(e / 256); g = np.floor(e - r * 256); b = np.floor((e - np.floor(e)) * 256)
    out = np.stack([r, g, b, np.where(ok, 255, 0)]).astype(np.uint8)
    out[:3, ~ok] = 0
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src'); ap.add_argument('--id', required=True); ap.add_argument('--name', required=True)
    ap.add_argument('--surface', type=float, required=True, help='lake surface elevation, m')
    ap.add_argument('--credit', required=True)
    ap.add_argument('--zmin', type=int, default=10); ap.add_argument('--zmax', type=int, default=15)
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'docs', 'bathy'))
    a = ap.parse_args()

    ds = gdal.Open(a.src)
    b = lonlat_bounds(ds)
    root = os.path.join(a.out, a.id)
    count, size = 0, 0
    for z in range(a.zmin, a.zmax + 1):
        x0, x1, y0, y1 = tile_range(b, z)
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                t = gdal.Warp('', ds, format='MEM', dstSRS='EPSG:3857', outputBounds=tile_bounds_3857(z, x, y),
                              width=256, height=256, resampleAlg='average', dstNodata=np.nan,
                              outputType=gdal.GDT_Float32)
                v = t.GetRasterBand(1).ReadAsArray()
                if not np.isfinite(v).any():
                    continue
                rgba = encode(v)
                mem = gdal.GetDriverByName('MEM').Create('', 256, 256, 4, gdal.GDT_Byte)
                for i in range(4):
                    mem.GetRasterBand(i + 1).WriteArray(rgba[i])
                path = os.path.join(root, str(z), str(x), f'{y}.png')
                os.makedirs(os.path.dirname(path), exist_ok=True)
                gdal.GetDriverByName('PNG').CreateCopy(path, mem, options=['ZLEVEL=9'])
                for f in (path + '.aux.xml',):
                    if os.path.exists(f): os.remove(f)
                count += 1; size += os.path.getsize(path)

    st = ds.GetRasterBand(1).ComputeStatistics(False)
    idx_path = os.path.join(a.out, 'index.json')
    idx = json.load(open(idx_path)) if os.path.exists(idx_path) else {'lakes': []}
    idx['lakes'] = [l for l in idx['lakes'] if l['id'] != a.id] + [{
        'id': a.id, 'name': a.name, 'surface': a.surface, 'credit': a.credit,
        'bounds': [round(v, 6) for v in b],            # west, south, east, north
        'zmin': a.zmin, 'zmax': a.zmax,
        'floorMin': round(st[0], 1), 'floorMax': round(st[1], 1),
    }]
    os.makedirs(a.out, exist_ok=True)
    json.dump(idx, open(idx_path, 'w'), indent=2)
    print(f'{a.name}: {count} tiles, {size / 1e6:.1f} MB, floor {st[0]:.0f}-{st[1]:.0f} m -> {root}')


if __name__ == '__main__':
    sys.exit(main())
