"""產生第十四週（8年級）範圍行動的參考解答 .sb3（Scratchy 建立作業時用這份）。

用法（在 repo 根目錄執行）：
    python teacher-notes/scripts/generate-week14-8-range-sb3.py [輸出路徑] [--bug 名稱]

預設輸出：
    teacher-notes/week14-8-range-solution.sb3

這週接續第十三週的專案（沒有起始專案），參考解答＝「W13 參考解答照講義改完」：
- 每一輪開始（重複3次裡面最上面）詢問「請輸入範圍最小值」「請輸入範圍最大值」，存進「最小值」「最大值」
  （老師指定每輪重新設定範圍；W14 不做防呆，防呆在 W15）
- 還是重複3次；答案改成隨機取數（最小值）到（最大值）
- 新變數「下限」「上限」：每一輪問完範圍後（重複直到之前）設為最小值、最大值
- 詢問改成「請輸入 （下限） ~ （上限） 之間的猜測數字」（老師的版本：變數前後都有空格）
- 太大了 → 上限設為猜測；太小了 → 下限設為猜測
  （老師指定的說法：答案30、猜50 → 下一次問「請輸入 1 ~ 50 之間的猜測數字」，上限就是猜過的50）
- 所有變數都建在舞台（適用於所有角色）

Scratchy 作業要設定的「模擬玩家輸入」：
    「詢問」依序回答：1, 200, 50, 75, 62, 56, 59, 60, 1, 80, 70, 60, 30, 120, 40, 50, 55, 60
    「隨機取數」固定為：60（三輪的範圍都包含60，Scratchy 才會照固定值給）
三輪的範圍分別是 1~200、1~80、30~120，分別猜 6、2、4 次（清單 [6, 2, 4]）。
只在最上面問一次範圍的作品，第2輪起回答錯位；寫死1~100的作品上限是100；
第3輪只出現「太小了」，上限要維持120：下限／上限放在重複外面的作品會不一樣。
跑完應該是：最小值 30、最大值 120、答案 60、猜測 60、次數 4、下限 55、上限 120、
成績紀錄 [6, 2, 4]，角色說「遊戲結束！你玩了3輪」。

這個檔案的 build_setup／build_round／rounds_loop 也給 W15（防呆）、W16（排序）的腳本 import，
所以有 guarded／range_check／use_var 這些參數；W14 自己都用預設值。

--bug 只給驗證用（模擬常見錯誤，確認 Scratchy 抓得到）：
    range-outside  範圍只在最上面問一次（沒有放進重複裡）
    reset-outside  「下限、上限設為最小／最大值」放在重複外面（第二輪起範圍沒有重來）
    swapped        太大了改下限、太小了改上限（改反了）
    no-update      詢問有用下限／上限，但猜完沒有更新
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
    '最小值': 'var-min-014', '最大值': 'var-max-014',
}
LIST_NAME = '成績紀錄'
LIST_ID = 'list-record-013'
LIST_FIELD = {'LIST': [LIST_NAME, LIST_ID]}
BUGS = {'range-outside', 'reset-outside', 'swapped', 'no-update', 'fixed-range'}
GUARD_MSG = '最小數字需小於最大數字！請重新輸入'  # W15 防呆用
RANGE_MSG = '不在範圍內！請重新輸入'  # W15 防呆用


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

    def if_else(self, cond, body1, body2):
        bid = self.add('control_if_else', {'CONDITION': [2, cond]})
        self.own(cond, bid)
        self.substack(bid, body1)
        self.blocks[bid]['inputs']['SUBSTACK2'] = [2, self.chain(bid, body2)]
        return bid

    def or_(self, a, b_):
        bid = self.add('operator_or', {'OPERAND1': [2, a], 'OPERAND2': [2, b_]})
        self.own(a, bid)
        self.own(b_, bid)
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


def build_setup(b, bug=None, guarded=False):
    """遊戲設定。回傳 (重複外面的積木, 每一輪最上面的積木)。
    W14：每一輪開始都問範圍最小／最大（老師2026-12-07指定每輪重新設定）。
    guarded=True（W15起）：重複外面先問要玩幾輪；每輪問完範圍，最小沒有比最大小就重問。"""
    outside = ask_into(b, '請輸入要玩幾輪', '總輪數') if guarded and bug != 'fixed-3' else []
    inside = ask_into(b, '請輸入範圍最小值', '最小值') + ask_into(b, '請輸入範圍最大值', '最大值')
    if guarded and bug != 'no-guard':
        guard = b.add('control_repeat_until')
        cond = b.compare('operator_lt', '最小值', '最大值')
        b.blocks[guard]['inputs']['CONDITION'] = [2, cond]
        b.own(cond, guard)
        b.substack(guard, [b.say_secs(b.text(GUARD_MSG))]
                   + ask_into(b, '請輸入範圍最小值', '最小值')
                   + ask_into(b, '請輸入範圍最大值', '最大值'))
        inside.append(guard)
    if bug == 'range-outside':
        return outside + inside, []
    return outside, inside


def build_round(b, bug=None, range_check=False):
    """一輪猜數字（W13 加上範圍提示）。回傳 (每輪開始的設定, 其他積木)。
    range_check=True（W15起）：猜的數字不在下限～上限之間就說提醒，這次不算。"""
    if bug == 'fixed-range':
        rand = b.add('operator_random', {'FROM': [1, [4, '1']], 'TO': [1, [4, '100']]})
        low_in, high_in = b.text(1), b.text(100)
    else:
        rand = b.add('operator_random', {'FROM': b.var_in('最小值'), 'TO': b.var_in('最大值')})
        low_in, high_in = b.var_in('最小值'), b.var_in('最大值')
    set_answer = b.set_var('答案', [3, rand, [10, '']], reporter=rand)
    set_count = b.set_var('次數', b.text(0))
    set_guess = b.set_var('猜測', b.text(0))
    set_low = b.set_var('下限', low_in)
    set_high = b.set_var('上限', high_in)

    inner_loop = b.add('control_repeat_until')
    cond = b.compare('operator_equals', '猜測', '答案')
    b.blocks[inner_loop]['inputs']['CONDITION'] = [2, cond]
    b.own(cond, inner_loop)
    question = b.join_all([('text', '請輸入 '), ('var', '下限'), ('text', ' ~ '),
                           ('var', '上限'), ('text', ' 之間的猜測數字')])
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
    judge = [count, too_big, too_small]
    if range_check and bug != 'no-range-check':
        out_of_range = b.or_(b.compare('operator_lt', '猜測', '下限'), b.compare('operator_gt', '猜測', '上限'))
        judge = [b.if_else(out_of_range, [b.say_secs(b.text(RANGE_MSG))], judge)]
    b.substack(inner_loop, [ask, store] + judge)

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


def rounds_loop(b, body, use_var=False):
    """W14 重複3次；use_var=True（W15起）重複（總輪數）次。"""
    times = [3, [12, '總輪數', b.vars['總輪數']], [6, '10']] if use_var else [1, [6, '3']]
    outer = b.add('control_repeat', {'TIMES': times})
    b.substack(outer, body)
    return outer


def build_script(b, bug=None, guarded=False, range_check=False, use_var=False):
    hat = b.add('event_whenflagclicked', top=(50, 50))
    clear = b.add('data_deletealloflist', fields=dict(LIST_FIELD))
    outside, ask_range = build_setup(b, bug, guarded)
    before_outer = [clear] + outside
    setup, rest = build_round(b, bug, range_check)
    if bug == 'reset-outside':
        before_outer += setup[3:]
        setup = setup[:3]
    outer = rounds_loop(b, ask_range + setup + rest, use_var)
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
