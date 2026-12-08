"""Local OCR is a locating aid only, never a source of customer text or VERIFIED status.
Run: uv run --python 3.12 --with tesserocr --with pillow --with pymupdf python -X utf8 scripts/iching-scan-locate.py
"""
import concurrent.futures
import hashlib
import json
import pathlib
import os
import threading
import pymupdf
import tesserocr
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
PDF = ROOT / 'reports/iching/source-scans/sibu-beiyao-zhouyi-zhengyi.pdf'
OUTPUT = ROOT / 'reports/iching/source-ocr'
MODEL = ROOT / 'reports/iching/source-scans/ocr-tools'
local = threading.local()

def read_page(page):
    dest = OUTPUT / f'page-{page:03}.json'
    if dest.exists():
        return page
    if not hasattr(local, 'api'):
        local.api = tesserocr.PyTessBaseAPI(path=os.path.relpath(MODEL), lang='chi_tra', psm=5)
        local.doc = pymupdf.open(PDF)
    pix = local.doc[page-1].get_pixmap(matrix=pymupdf.Matrix(2,2))
    image = Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
    local.api.SetImage(image)
    text = local.api.GetUTF8Text()
    record = {'pdfPage':page,'purpose':'LOCATING_ONLY_NOT_VERIFIED',
              'ocrText':text,'confidence':local.api.MeanTextConf(),
              'imagePixelSha256':hashlib.sha256(pix.samples).hexdigest()}
    dest.write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    return page

if __name__ == '__main__':
    OUTPUT.mkdir(parents=True,exist_ok=True)
    # Volumes 1-6 are the hexagram commentary; volume 7 begins on PDF page 362.
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for count,page in enumerate(pool.map(read_page,range(33,362)),1):
            if count % 10 == 0 or count==329:
                print(f'LOCATING_ONLY: {count}/329 pages; last={page}',flush=True)
