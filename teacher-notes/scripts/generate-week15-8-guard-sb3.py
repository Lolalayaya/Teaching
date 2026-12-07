"""產生第十五週（8年級）防呆行動的參考解答 .sb3（Scratchy 建立作業時用這份）。

用法（在 repo 根目錄執行）：
    python teacher-notes/scripts/generate-week15-8-guard-sb3.py [輸出路徑] [--bug 名稱]

預設輸出：
    teacher-notes/week15-8-guard-solution.sb3

這週接續第十四週的專案，參考解答＝「W14 參考解答照講義改完」（積木都由
generate-week14-8-range-sb3.py 產生，這裡只是把 W15 的三個升級打開）：
- 防呆1 自訂輪數：最上面詢問「請輸入要玩次數」存進「總輪數」，重複3次 → 重複（總輪數）次
- 防呆2 範圍：每輪問完範圍後，重複直到（最小值 < 最大值）｛說「最小數字需小於最大數字！請重新輸入」持續2秒，再問一次最小、最大｝
  （老師說「下限不能大於上限」；相等時範圍只有一個數字，也一起擋掉）
- 防呆3 猜的數字：將猜測設為回答之後，
    如果 （猜測 < 下限）或（猜測 > 上限） 那麼 說「不在範圍內！請重新輸入」持續2秒
    否則 次數改變1、太大了／太小了（原本的積木整串拖進「否則」）
  用「如果…否則」而不是再寫一個「重複直到」：外面的重複直到本來就會再問一次，不用再拼一次4層字串組合

Scratchy 作業要設定的「模擬玩家輸入」：
    「詢問」依序回答：4, 200, 1, 1, 200, 50, 30, 75, 62, 56, 59, 60, 1, 80, 70, 90, 60, 30, 120, 40, 50, 55, 60, 1, 100, 30, 50, 60
    「隨機取數」固定為：60
先問玩4輪。第1輪範圍故意輸入最小200、最大1（要被防呆擋下來），再輸入1、200；之後每輪範圍 1~80、30~120、1~100。
第1輪猜50（太小，範圍50~200）後故意猜30、第2輪猜70（太大，範圍1~70）後故意猜90：都要被擋下來、不算次數。
四輪分別猜 6、2、4、3 次（清單 [6, 2, 4, 3]，W16 拿來排序）。
沒有防呆3的作品清單是 [7, 3, 4, 3]；寫死重複3次的作品清單只有3筆；沒有防呆2的作品後面的回答全部錯位。
跑完應該是：總輪數 4、最小值 1、最大值 100、答案 60、猜測 60、次數 3、下限 50、上限 100、
成績紀錄 [6, 2, 4, 3]，角色說「遊戲結束！你玩了4輪」。

--bug 只給驗證用（模擬常見錯誤，確認 Scratchy 抓得到）：
    fixed-3         沒問要玩幾輪，還是重複3次
    no-guard        沒有防呆2（最小200、最大1也照玩）
    no-range-check  沒有防呆3（超出範圍的數字也算一次）
"""

import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    'w14', Path(__file__).with_name('generate-week14-8-range-sb3.py'))
w14 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(w14)

VARS = {**w14.VARS, '總輪數': 'var-rounds-015'}
BUGS = {'fixed-3', 'no-guard', 'no-range-check'}


def build_setup(b, bug=None):
    return w14.build_setup(b, bug, guarded=True)


def build_round(b, bug=None):
    return w14.build_round(b, bug, range_check=True)


def rounds_loop(b, body, bug=None):
    return w14.rounds_loop(b, body, use_var=bug != 'fixed-3')


if __name__ == '__main__':
    bug, out = w14.parse_args(BUGS, w14.ROOT / 'teacher-notes' / 'week15-8-guard-solution.sb3')
    b = w14.Blocks(VARS, prefix='g15')
    w14.build_script(b, bug, guarded=True, range_check=True, use_var=bug != 'fixed-3')
    w14.write_sb3(w14.build_project(b.blocks, VARS), out)
