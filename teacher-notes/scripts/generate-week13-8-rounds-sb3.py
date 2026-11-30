"""產生第十三週（8年級）紀錄行動的參考解答 .sb3（Scratchy 建立作業時用這份）。

用法（在 repo 根目錄執行）：
    python teacher-notes/scripts/generate-week13-8-rounds-sb3.py [輸出路徑] [--bug 名稱]

預設輸出：
    teacher-notes/week13-8-rounds-solution.sb3

這週接續第十二週的專案（沒有起始專案），參考解答＝「W12 參考解答照講義改完」：
- 角色維持 Sprite1；答案、猜測、次數三個變數＋清單「成績紀錄」都建在舞台
- 最外面先「刪除成績紀錄的所有項目」，再用「重複 3 次」把一輪猜數字整段包起來
- 每輪開始重設答案（隨機）、次數、猜測；猜中後「說…持續2秒」，再「新增次數到成績紀錄」
- 三輪結束後說「遊戲結束！你玩了（成績紀錄的長度）輪」

Scratchy 作業要設定的「模擬玩家輸入」：
    「詢問」依序回答：50, 75, 62, 56, 59, 60, 70, 60, 50, 80, 65, 60
    「隨機取數」固定為：60
三輪分別猜 6、2、4 次。跑完應該是：答案 60、猜測 60、次數 4、成績紀錄 [6, 2, 4]，
角色說「遊戲結束！你玩了3輪」。

--bug 只給驗證用（模擬常見錯誤，確認 Scratchy 抓得到）：
    guess-outside  「猜測設為0」放在重複3次外面（第二輪起一次都沒問就猜中）
    count-outside  「次數設為0」放在重複3次外面（次數一路累加）
    clear-inside   「刪除所有項目」放進重複3次裡面（清單只剩最後一筆）
    no-clear       沒有「刪除所有項目」
    fixed-50       答案寫死成50（測完沒改回隨機）
"""

import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSET_SOURCE = ROOT / 'materials' / 'week6-8-scan-starter.sb3'

SPRITE = 'Sprite1'
VARS = {'答案': 'var-answer-012', '猜測': 'var-guess-012', '次數': 'var-count-012'}
LIST_NAME = '成績紀錄'
LIST_ID = 'list-record-013'
QUESTION = '猜一個1～100的數字'
ROUNDS = 3
BUGS = {'guess-outside', 'count-outside', 'clear-inside', 'no-clear', 'fixed-50'}


class Blocks:
    def __init__(self):
        self.blocks = {}
        self.n = 0

    def add(self, opcode, inputs=None, fields=None, top=None):
        self.n += 1
        bid = f'g13_{self.n}'
        self.blocks[bid] = {
            'opcode': opcode, 'next': None, 'parent': None,
            'inputs': inputs or {}, 'fields': fields or {},
            'shadow': False, 'topLevel': top is not None,
        }
        if top is not None:
            self.blocks[bid]['x'], self.blocks[bid]['y'] = top
        return bid

    def chain(self, parent, ids, under_hat=False):
        if under_hat:
            self.blocks[parent]['next'] = ids[0]
        prev = parent
        for k, bid in enumerate(ids):
            self.blocks[bid]['parent'] = prev
            if k > 0:
                self.blocks[prev]['next'] = bid
            prev = bid
        return ids[0]

    def own(self, child, parent):
        self.blocks[child]['parent'] = parent
        return child

    def substack(self, container, body):
        self.blocks[container]['inputs']['SUBSTACK'] = [2, self.chain(container, body)]

    @staticmethod
    def text(v):
        return [1, [10, str(v)]]

    @staticmethod
    def var_in(name):
        return [3, [12, name, VARS[name]], [10, '']]

    def set_var(self, name, value_input, reporter=None):
        bid = self.add('data_setvariableto', {'VALUE': value_input}, {'VARIABLE': [name, VARS[name]]})
        if reporter:
            self.own(reporter, bid)
        return bid

    def compare(self, opcode, a, b_):
        return self.add(opcode, {'OPERAND1': self.var_in(a), 'OPERAND2': self.var_in(b_)})

    def say_secs(self, message_input, reporter=None):
        bid = self.add('looks_sayforsecs', {'MESSAGE': message_input, 'SECS': [1, [4, '2']]})
        if reporter:
            self.own(reporter, bid)
        return bid

    def if_then(self, cond, body):
        bid = self.add('control_if', {'CONDITION': [2, cond]})
        self.own(cond, bid)
        self.substack(bid, body)
        return bid

    def join(self, a_input, b_input, children=()):
        bid = self.add('operator_join', {'STRING1': a_input, 'STRING2': b_input})
        for c in children:
            self.own(c, bid)
        return bid

    def clear_list(self):
        return self.add('data_deletealloflist', fields={'LIST': [LIST_NAME, LIST_ID]})


def build_script(b, bug=None):
    hat = b.add('event_whenflagclicked', top=(50, 50))

    # 每輪開始的設定
    if bug == 'fixed-50':
        set_answer = b.set_var('答案', b.text(50))
    else:
        rand = b.add('operator_random', {'FROM': [1, [4, '1']], 'TO': [1, [4, '100']]})
        set_answer = b.set_var('答案', [3, rand, [10, '']], reporter=rand)
    set_count = b.set_var('次數', b.text(0))
    set_guess = b.set_var('猜測', b.text(0))

    # 內層：一輪猜數字（跟第十二週一樣）
    inner_loop = b.add('control_repeat_until')
    cond = b.compare('operator_equals', '猜測', '答案')
    b.blocks[inner_loop]['inputs']['CONDITION'] = [2, cond]
    b.own(cond, inner_loop)
    ask = b.add('sensing_askandwait', {'QUESTION': b.text(QUESTION)})
    answer = b.add('sensing_answer')
    store = b.set_var('猜測', [3, answer, [10, '']], reporter=answer)
    count = b.add('data_changevariableby', {'VALUE': [1, [4, '1']]}, {'VARIABLE': ['次數', VARS['次數']]})
    too_big = b.if_then(b.compare('operator_gt', '猜測', '答案'),
                        [b.say_secs(b.text('太大了'))])
    too_small = b.if_then(b.compare('operator_lt', '猜測', '答案'),
                          [b.say_secs(b.text('太小了'))])
    b.substack(inner_loop, [ask, store, count, too_big, too_small])

    # 猜中：說「答對了！你猜了（次數）次」持續2秒（下一輪的詢問會蓋掉只用「說」的話）
    j1 = b.join(b.text('答對了！你猜了'), b.var_in('次數'))
    j2 = b.join([3, j1, [10, '']], b.text('次'), children=[j1])
    say_round = b.say_secs([3, j2, [10, '']], reporter=j2)
    add_record = b.add('data_addtolist', {'ITEM': b.var_in('次數')}, {'LIST': [LIST_NAME, LIST_ID]})

    # 外層：重複 3 次
    outer = b.add('control_repeat', {'TIMES': [1, [6, str(ROUNDS)]]})
    round_body = [set_answer, set_count, set_guess, inner_loop, say_round, add_record]
    before_outer = [] if bug == 'no-clear' else [b.clear_list()]
    if bug == 'guess-outside':
        round_body.remove(set_guess)
        before_outer.append(set_guess)
    if bug == 'count-outside':
        round_body.remove(set_count)
        before_outer.append(set_count)
    if bug == 'clear-inside':
        round_body.insert(0, before_outer.pop(0))
    b.substack(outer, round_body)

    # 遊戲結束：說「遊戲結束！你玩了（成績紀錄的長度）輪」
    length = b.add('data_lengthoflist', fields={'LIST': [LIST_NAME, LIST_ID]})
    e1 = b.join(b.text('遊戲結束！你玩了'), [3, length, [10, '']], children=[length])
    e2 = b.join([3, e1, [10, '']], b.text('輪'), children=[e1])
    say_end = b.add('looks_say', {'MESSAGE': [3, e2, [10, '']]})
    b.own(e2, say_end)

    b.chain(hat, before_outer + [outer, say_end], under_hat=True)


def build_project(bug=None):
    src = json.loads(zipfile.ZipFile(ASSET_SOURCE).read('project.json').decode('utf-8'))
    stage, sprite = src['targets'][0], src['targets'][1]
    b = Blocks()
    build_script(b, bug)
    stage = {
        **stage,
        'variables': {vid: [name, 0] for name, vid in VARS.items()},
        'lists': {LIST_ID: [LIST_NAME, []]},
    }
    sprite = {**sprite, 'name': SPRITE, 'variables': {}, 'lists': {}, 'blocks': b.blocks, 'x': 0, 'y': 0}
    return {**src, 'targets': [stage, sprite], 'monitors': []}


def write_sb3(project, out):
    src = zipfile.ZipFile(ASSET_SOURCE)
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('project.json', json.dumps(project, ensure_ascii=False))
        for name in src.namelist():
            if name != 'project.json':
                z.writestr(name, src.read(name))
    print(f'寫出 {out}')


if __name__ == '__main__':
    argv = sys.argv[1:]
    bug = None
    if '--bug' in argv:
        i = argv.index('--bug')
        bug = argv[i + 1]
        del argv[i:i + 2]
        if bug not in BUGS:
            sys.exit(f'--bug 只能是：{", ".join(sorted(BUGS))}')
    out = Path(argv[0]) if argv else ROOT / 'teacher-notes' / 'week13-8-rounds-solution.sb3'
    write_sb3(build_project(bug), out)
