"""AniQuiz for Windows, Python 3.10+. Run once and select your local AniQuiz launcher.
Run with --remove to unregister the protocol. No administrator privileges required.
"""
import json, os, re, subprocess, sys
from pathlib import Path
from urllib.request import Request, urlopen
from tkinter import Tk, Text, filedialog, messagebox, Button, END
import shutil

API = "https://ywcckuiukerosgtsiwsr.supabase.co/rest/v1/rpc/aq_download"
KEY = "sb_publishable_PCUAZcxHG8eX8R8VlEob3Q_DzAFystB"
ROOT = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "AniQuizBridge"
REG = r"Software\Classes\aniquiz"

def register():
    import winreg as reg
    path = filedialog.askopenfilename(title="Wybierz zaufany program AniQuiz", filetypes=[("AniQuiz", "*.exe *.bat *.cmd quiz_server.py")])
    if not path:
        return
    app = Path(path).resolve(strict=True)
    if not app.is_file() or (app.suffix.lower() not in (".exe",".bat",".cmd") and app.name!="quiz_server.py"):
        raise ValueError("Wybierz plik programu AniQuiz.")
    script = ROOT / "AniQuiz.py"
    if Path(__file__).resolve()!=script:
        shutil.copyfile(__file__, script)
    (ROOT/"app.txt").write_text(str(app),encoding="utf-8")
    python = Path(sys.executable).with_name("pythonw.exe")
    if not python.is_file():
        python = Path(sys.executable)
    with reg.CreateKey(reg.HKEY_CURRENT_USER, REG) as key:
        reg.SetValueEx(key,"",0,reg.REG_SZ,"URL:AniQuiz")
        reg.SetValueEx(key,"URL Protocol",0,reg.REG_SZ,"")
        with reg.CreateKey(key,r"shell\open\command") as cmd:
            reg.SetValueEx(cmd,"",0,reg.REG_SZ,f'"{python}" -I "{script}" "%1"')
    messagebox.showinfo("AniQuiz","Gotowe. W profilu administratora wybierz „Otwórz zgłoszenia w AniQuiz”.")

def receive(uri):
    match = re.fullmatch(r"aniquiz://requests/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})/?",uri)
    if not match:
        raise ValueError("Nieprawidłowy link.")
    req = Request(API,data=json.dumps({"ticket":match[1]}).encode(),headers={"apikey":KEY,"Content-Type":"application/json"})
    with urlopen(req, timeout=20) as res:
        data = res.read(8388609)
    if len(data)>8388608:
        raise ValueError("Za duża paczka.")
    pack = json.loads(data)
    if pack.get("format")!="AniQuiz/1" or not isinstance(pack.get("requests"),list):
        raise ValueError("Nieprawidłowy format.")
    if not all(isinstance(row,dict) and isinstance(row.get("subject"),str) for row in pack["requests"]):
        raise ValueError("Nieprawidłowe zgłoszenie.")
    return pack

def launch(uri):
    app = Path((ROOT/"app.txt").read_text(encoding="utf-8")).resolve(strict=True)
    pack = receive(uri)
    dest = ROOT/"requests.json"
    tmp = ROOT/"requests.tmp"
    tmp.write_text(json.dumps(pack,ensure_ascii=False,indent=2),encoding="utf-8")
    tmp.replace(dest)
    rows=pack["requests"]
    window.title(f"AniQuiz · Zgłoszenia ({len(rows)})")
    window.deiconify()
    Button(window,text="Otwórz folder paczki",command=lambda:os.startfile(str(ROOT))).pack(fill="x")
    box=Text(window,bg="#111923",fg="#eef4ff",wrap="word",padx=20,pady=20)
    box.pack(fill="both",expand=True)
    for i,row in enumerate(rows,1):
        box.insert(END,f"{i}. {row['subject']}\n")
        box.insert(END," · ".join(str(row[k]) for k in ("anime","artist","song") if row.get(k))+"\n")
        box.insert(END,str(row.get("details") or "")+"\n\n")
    box.config(state="disabled")
    args=[str(sys.executable),str(app)] if app.name=="quiz_server.py" else [str(app)]
    subprocess.Popen(args,cwd=app.parent,shell=False)
    window.mainloop()

if __name__=="__main__":
    window=Tk()
    window.withdraw()
    try:
        ROOT.mkdir(parents=True,exist_ok=True)
        if len(sys.argv)==1:
            register()
        elif sys.argv[1:]==["--remove"]:
            import winreg as reg
            for suffix in [r"\shell\open\command",r"\shell\open",r"\shell",""]:
                reg.DeleteKey(reg.HKEY_CURRENT_USER,REG+suffix)
        elif len(sys.argv)==2:
            launch(sys.argv[1])
    except Exception as exc:
        messagebox.showerror("AniQuiz",f"{exc}\nWygeneruj nową paczkę lub ponownie wskaż program.")
