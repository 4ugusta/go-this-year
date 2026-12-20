#!/bin/sh
# Rebuilds public/data and public/tex from the open sources. About 450 MB of downloads. Needs python3.
set -e; cd "$(dirname "$0")/.."; mkdir -p data-raw/terr public/data public/tex; cd data-raw
g(){ [ -s "$1" ] || curl -fsSL --retry 3 -o "$1" "$2"; }
NE=https://naciscdn.org/naturalearth; GN=https://download.geonames.org/export/dump; PSL=https://downloads.psl.noaa.gov/Datasets/udel.airt.precip
g cities500.zip $GN/cities500.zip; g admin1.txt $GN/admin1CodesASCII.txt; g countryInfo.txt $GN/countryInfo.txt
g airports.csv https://davidmegginson.github.io/ourairports-data/airports.csv
g roads.zip $NE/10m/cultural/ne_10m_roads.zip; g rail.zip $NE/10m/cultural/ne_10m_railroads.zip; g admin0.zip $NE/50m/cultural/ne_50m_admin_0_countries.zip; g admin0-ind.zip $NE/10m/cultural/ne_10m_admin_0_countries_ind.zip; g land10.zip $NE/10m/physical/ne_10m_coastline.zip; g ne2.zip $NE/50m/raster/NE2_50M_SR_W.zip
g passport.csv https://raw.githubusercontent.com/ilyankou/passport-index-dataset/master/passport-index-tidy-iso2.csv
g fx.json https://open.er-api.com/v6/latest/USD
g air.nc $PSL/air.mon.v501.ltm.nc; g precip.nc $PSL/precip.mon.v501.ltm.nc
for i in PA.NUS.PRVT.PP PA.NUS.PPP PA.NUS.FCRF NY.GDP.PCAP.CD; do g wb_$i.json "https://api.worldbank.org/v2/country/all/indicator/$i?format=json&per_page=20000&date=2014:2026"; done
for x in 0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do for y in 0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do g terr/${x}_$y.png https://s3.amazonaws.com/elevation-tiles-prod/terrarium/4/$x/$y.png; done; done
unzip -qo cities500.zip; for z in roads rail admin0 admin0-ind land10 ne2; do unzip -qo $z.zip -d $z; done
[ -d venv ] || { python3 -m venv venv; venv/bin/pip -q install numpy pillow netCDF4 pyshp; }
cd ..; P=data-raw/venv/bin/python; $P scripts/build_raster.py; $P scripts/build_graph.py roads; $P scripts/build_graph.py rail; $P scripts/build_places.py
