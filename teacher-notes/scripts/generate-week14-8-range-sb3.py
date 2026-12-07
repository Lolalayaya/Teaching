"""產生第十四週（8年級）範圍行動的參考解答 .sb3（Scratchy 建立作業時用這份）。

用法（在 repo 根目錄執行）：
    python teacher-notes/scripts/generate-week14-8-range-sb3.py [輸出路徑] [--bug 名稱]

預設輸出：
    teacher-notes/week14-8-range-solution.sb3

這週接續第十三週的專案（沒有起始專案），參考解答＝「W13 參考解答照講義改完」：
- 一開始先問三件事，存進「總輪數」「最小數字」「最大數字」：
    詢問「要玩幾輪？」／「範圍最小的數字是？」／「範圍最大的數字是？」
- 防呆：重複直到（最小數字 < 最大數字）｛說「最小數字要比最大數字小，請重新輸入」持續2秒，再問一次最小、最大｝
  （老師說「下限不能大於上限」；相等時範圍只有一個數字，也一起擋掉）
- 重複3次改成重複（總輪數）次；答案改成隨機取數（最小數字）到（最大數字）
- 新變數「下限」「上限」：每一輪開始（重複裡、重複直到之前）設為最小數字、最大數字
- 詢問改成「請輸入 （下限）~（上限） 之中的猜測數字」
- 太大了 → 上限設為猜測；太小了 → 下限設為猜測
  （老師指定的說法：答案30、猜50 → 下一次問「請輸入 1~50 之中的猜測數字」，上限就是猜過的50）
- 所有變數都建在舞台（適用於所有角色）

Scratchy 作業要設定的「模擬玩家輸入」：
    「詢問」依序回答：4, 200, 1, 1, 200, 50, 75, 62, 56, 59, 60, 70, 60, 40, 50, 55, 60, 30, 50, 60
    「隨機取數」固定為：60
前5個是遊戲設定：玩4輪；先故意輸入最小200、最大1（要被防呆擋下來），再輸入1、200。
四輪分別猜 6、2、4、3 次（清單 [6, 2, 4, 3]，W15 拿來排序）。
第3、4輪只出現「太小了」，上限要維持200：下限／上限沒有每輪重設的作品會停在第2輪的70；
寫死1~100的作品上限是100；寫死重複3次的作品清單只有3筆；沒有防呆的作品後面的回答全部錯位。
跑完應該是：總輪數 4、最小數字 1、最大數字 200、答案 60、猜測 60、次數 3、下限 50、上限 200、
成績紀錄 [6, 2, 4, 3]，角色說「遊戲結束！你玩了4輪」。

--bug 只給驗證用（模擬常見錯誤，確認 Scratchy 抓得到）：
    reset-outside  「下限、上限設為最小／最大數字」放在重複外面（第二輪起範圍沒有重來）
    swapped        太大了改下限、太小了改上限（改反了）
    no-update      詢問有用下限／上限，但猜完沒有更新
    no-guard       沒有防呆（最小200、最大1也照玩）
    fixed-3        沒問要玩幾輪，還是重複3次
    fixed-range    有問範圍，但答案還是隨機1到100、下限上限還是設1和100
"""

import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSET_SOURCE = ROOT / 'materials' / 'week6-8-scan-starter.sb3'

SPRITE = 'Sprite1'
VARS = {
    '答案': 'var-answer-012', '猜測': 'var-guess-012', '次數': 'var-count-012',
    '下限': 'var-low-014', '上限': 'var-high-014',
    '總輪數': 'var-rounds-014', '最小數字': 'var-min-014', '最大數字': 'var-max-014',
}
LIST_NAME = '成績紀錄'
LIST_ID = 'list-record-013'
LIST_FIELD = {'LIST': [LIST_NAME, LIST_ID]}
BUGS = {'reset-outside', 'swapped', 'no-update', 'no-guard', 'fixed-3', 'fixed-range'}
GUARD_MSG = '最小數字要比最大數字小，請重新輸入'


class Blocks:
    def __init__(self, vars_, prefix='g14'):
        self.blocks = {}
        self.n = 0
        self.vars = vars_
        self.prefix = prefix

    def add(self, opcode, inputs=None, fields=None, top=None):
        self.n += 1
        bid = f'{self.prefix}_{self.n}'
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

    def var_in(self, name):
        return [3, [12, name, self.vars[name]], [10, '']]

    def index_var(self, name):
        return [3, [12, name, self.vars[name]], [7, '1']]

    def set_var(self, name, value_input, reporter=None):
        bid = self.add('data_setvariableto', {'VALUE': value_input}, {'VARIABLE': [name, self.vars[name]]})
        if reporter:
            self.own(reporter, bid)
        return bid

    def change_var(self, name, by=1):
        return self.add('data_changevariableby', {'VALUE': [1, [4, str(by)]]},
                        {'VARIABLE': [name, self.vars[name]]})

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

    def join_all(self, parts):
        """parts：每個是 ('text', 字) 或 ('var', 變數名)。由右往左包成巢狀字串組合。"""
        def as_input(p):
            return self.text(p[1]) if p[0] == 'text' else self.var_in(p[1])
        right = as_input(parts[-1])
        child = None
        for p in reversed(parts[:-1]):
            child = self.join(as_input(p), right, children=[child] if child else [])
            right = [3, child, [10, '']]
        return child


def ask_into(b, question, var):
    """詢問 question，再把回答存進 var。回傳兩個積木。"""
    ask = b.add('sensing_askandwait', {'QUESTION': b.text(question)})
    answer = b.add('sensing_answer')
    return [ask, b.set_var(var, [3, answer, [10, '']], reporter=answer)]


def build_setup(b, bug=None):
    """遊戲開始前：問要玩幾輪、範圍最小／最大，最小沒有比最大小就重問。回傳積木串。"""
    blocks = [] if bug == 'fixed-3' else ask_into(b, '要玩幾輪？', '總輪數')
    blocks += ask_into(b, '範圍最小的數字是？', '最小數字')
    blocks += ask_into(b, '範圍最大的數字是？', '最大數字')
    if bug == 'no-guard':
        return blocks
    guard = b.add('control_repeat_until')
    cond = b.compare('operator_lt', '最小數字', '最大數字')
    b.blocks[guard]['inputs']['CONDITION'] = [2, cond]
    b.own(cond, guard)
    b.substack(guard, [b.say_secs(b.text(GUARD_MSG))]
               + ask_into(b, '範圍最小的數字是？', '最小數字')
               + ask_into(b, '範圍最大的數字是？', '最大數字'))
    return blocks + [guard]


def build_round(b, bug=None):
    """W14 的一輪猜數字（W13 加上範圍提示）。回傳 (每輪開始的設定, 其他積木)。"""
    if bug == 'fixed-range':
        rand = b.add('operator_random', {'FROM': [1, [4, '1']], 'TO': [1, [4, '100']]})
        low_in, high_in = b.text(1), b.text(100)
    else:
        rand = b.add('operator_random', {'FROM': b.var_in('最小數字'), 'TO': b.var_in('最大數字')})
        low_in, high_in = b.var_in('最小數字'), b.var_in('最大數字')
    set_answer = b.set_var('答案', [3, rand, [10, '']], reporter=rand)
    set_count = b.set_var('次數', b.text(0))
    set_guess = b.set_var('猜測', b.text(0))
    set_low = b.set_var('下限', low_in)
    set_high = b.set_var('上限', high_in)

    inner_loop = b.add('control_repeat_until')
    cond = b.compare('operator_equals', '猜測', '答案')
    b.blocks[inner_loop]['inputs']['CONDITION'] = [2, cond]
    b.own(cond, inner_loop)
    question = b.join_all([('text', '請輸入 '), ('var', '下限'), ('text', '~'),
                           ('var', '上限'), ('text', ' 之中的猜測數字')])
    ask = b.add('sensing_askandwait', {'QUESTION': [3, question, [10, '']]})
    b.own(question, ask)
    answer = b.add('sensing_answer')
    store = b.set_var('猜測', [3, answer, [10, '']], reporter=answer)
    count = b.change_var('次數')
    big_target, small_target = ('下限', '上限') if bug == 'swapped' else ('上限', '下限')
    big_body = [b.say_secs(b.text('太大了'))]
    small_body = [b.say_secs(b.text('太小了'))]
    if bug != 'no-update':
        big_body.append(b.set_var(big_target, b.var_in('猜測')))
        small_body.append(b.set_var(small_target, b.var_in('猜測')))
    too_big = b.if_then(b.compare('operator_gt', '猜測', '答案'), big_body)
    too_small = b.if_then(b.compare('operator_lt', '猜測', '答案'), small_body)
    b.substack(inner_loop, [ask, store, count, too_big, too_small])

    j1 = b.join(b.text('答對了！你猜了'), b.var_in('次數'))
    j2 = b.join([3, j1, [10, '']], b.text('次'), children=[j1])
    say_round = b.say_secs([3, j2, [10, '']], reporter=j2)
    add_record = b.add('data_addtolist', {'ITEM': b.var_in('次數')}, dict(LIST_FIELD))
    setup = [set_answer, set_count, set_guess, set_low, set_high]
    return setup, [inner_loop, say_round, add_record]


def say_game_over(b, secs):
    ln = b.add('data_lengthoflist', fields=dict(LIST_FIELD))
    e1 = b.join(b.text('遊戲結束！你玩了'), [3, ln, [10, '']], children=[ln])
    e2 = b.join([3, e1, [10, '']], b.text('輪'), children=[e1])
    if secs:
        return b.say_secs([3, e2, [10, '']], reporter=e2)
    say_end = b.add('looks_say', {'MESSAGE': [3, e2, [10, '']]})
    b.own(e2, say_end)
    return say_end


def rounds_loop(b, body, bug=None):
    """重複（總輪數）次。"""
    times = [1, [6, '3']] if bug == 'fixed-3' else [3, [12, '總輪數', b.vars['總輪數']], [6, '10']]
    outer = b.add('control_repeat', {'TIMES': times})
    b.substack(outer, body)
    return outer


def build_script(b, bug=None):
    hat = b.add('event_whenflagclicked', top=(50, 50))
    clear = b.add('data_deletealloflist', fields=dict(LIST_FIELD))
    before_outer = [clear] + build_setup(b, bug)
    setup, rest = build_round(b, bug)
    if bug == 'reset-outside':
        before_outer += setup[3:]
        setup = setup[:3]
    outer = rounds_loop(b, setup + rest, bug)
    b.chain(hat, before_outer + [outer, say_game_over(b, secs=False)], under_hat=True)


def build_project(blocks, vars_):
    src = json.loads(zipfile.ZipFile(ASSET_SOURCE).read('project.json').decode('utf-8'))
    stage, sprite = src['targets'][0], src['targets'][1]
    stage = {
        **stage,
        'variables': {vid: [name, 0] for name, vid in vars_.items()},
        'lists': {LIST_ID: [LIST_NAME, []]},
    }
    sprite = {**sprite, 'name': SPRITE, 'variables': {}, 'lists': {}, 'blocks': blocks, 'x': 0, 'y': 0}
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


def parse_args(bugs, default_out):
    argv = sys.argv[1:]
    bug = None
    if '--bug' in argv:
        i = argv.index('--bug')
        bug = argv[i + 1]
        del argv[i:i + 2]
        if bug not in bugs:
            sys.exit(f'--bug 只能是：{", ".join(sorted(bugs))}')
    return bug, (Path(argv[0]) if argv else default_out)


if __name__ == '__main__':
    bug, out = parse_args(BUGS, ROOT / 'teacher-notes' / 'week14-8-range-solution.sb3')
    b = Blocks(VARS)
    build_script(b, bug)
    write_sb3(build_project(b.blocks, VARS), out)
