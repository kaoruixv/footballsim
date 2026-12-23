import re, pathlib, unicodedata
src=pathlib.Path(__file__).resolve().parents[1]/"src/data"
def norm(name): return ''.join(c for c in unicodedata.normalize('NFKD',name.casefold()) if c.isalnum())
codes={}
for file in (src/'nations').glob('*.ts'):
    if file.name=='historical.ts': continue
    for id,code in re.findall(r"mkNation\('([^']+)',\s*'[^']+',\s*'([^']+)'",file.read_text()): codes[code]=id
codes.update({'DEU':'germany','CSK':'czechoslovakia','DDR':'east_germany','SUN':'ussr','YUG':'yugoslavia','SCG':'serbia_montenegro','IDN':'dutch_east_indies','COD':'zaire','BGR':'bulgaria','CHE':'switzerland','DNK':'denmark','DZA':'algeria','HRV':'croatia','IRL':'ireland','NLD':'netherlands','PRT':'portugal','PRY':'paraguay','ROU':'romania','SAU':'saudi_arabia','SLV':'el_salvador','SVK':'slovakia','SVN':'slovenia','URY':'uruguay','TTO':'trinidad_tobago','ZAF':'south_africa','ARE':'uae','CRI':'costa_rica','HND':'honduras','GRC':'greece','HTI':'haiti','NGA':'nigeria','TUN':'tunisia','JPN':'japan','CZE':'czechia','CHN':'china','KOR':'south_korea','PRK':'north_korea','TUR':'turkey'})
