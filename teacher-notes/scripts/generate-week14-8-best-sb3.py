"""產生第十四週（8年級）排名行動的參考解答 .sb3（Scratchy 建立作業時用這份）。

用法（在 repo 根目錄執行）：
    python teacher-notes/scripts/generate-week14-8-best-sb3.py [輸出路徑] [--bug 名稱]

預設輸出：
    teacher-notes/week14-8-best-solution.sb3

這週接續第十三週的專案（沒有起始專案），參考解答＝「W13 參考解答照講義改完」：
- W13 的部分不動，只把最後「說出遊戲結束…」改成「說出…持續2秒」
- 重複3次的下面接選擇排序（由小到大：比較用「＜」，變數叫「最小值位置」）
- 最後說「最佳成績：猜（成績紀錄的第1項）次」
- 新變數 輪次、i、最小值位置、暫存 都建在舞台（適用於所有角色）

Scratchy 作業的「模擬玩家輸入」跟 W13 完全一樣：
    「詢問」依序回答：50, 75, 62, 56, 59, 60, 70, 60, 50, 80, 65, 60
    「隨機取數」固定為：60
三輪分別猜 6、2、4 次，排序前清單 [6, 2, 4]。跑完應該是：
成績紀錄 [2, 4, 6]、輪次 3、i 3、最小值位置 3、暫存 6，角色說「最佳成績：猜2次」。

--bug 只給驗證用（模擬常見錯誤，確認 Scratchy 抓得到）：
    gt             比較符號沒改，還是「＞」（排成由大到小）
    one-round      沒有外層迴圈，只排一輪
    no-temp        交換沒用暫存（直接互相替換）
    inner-minus-1  內層重複寫成「清單長度 − 1」（應該是 − 輪次）
    best-count     最佳成績用「次數」而不是「成績紀錄的第1項」
    sort-inside    排序放進重複3次裡面（每輪添加完就排一次）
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
    '輪次': 'var-round-014', 'i': 'var-i-014', '最小值位置': 'var-minpos-014', '暫存': 'var-temp-014',
}
LIST_NAME = '成績紀錄'
LIST_ID = 'list-record-013'
LIST_FIELD = {'LIST': [LIST_NAME, LIST_ID]}
QUESTION = '請輸入猜測數字'
ROUNDS = 3
BUGS = {'gt', 'one-round', 'no-temp', 'inner-minus-1', 'best-count', 'sort-inside'}


class Blocks:
    def __init__(self):
        self.blocks = {}
        self.n = 0

    def add(self, opcode, inputs=None, fields=None, top=None):
        self.n += 1
        bid = f'g14_{self.n}'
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

    @staticmethod
    def index_var(name):
        return [3, [12, name, VARS[name]], [7, '1']]

    def reporter_in(self, reporter, parent_shadow=(10, '')):
        return [3, reporter, list(parent_shadow)]

    def set_var(self, name, value_input, reporter=None):
        bid = self.add('data_setvariableto', {'VALUE': value_input}, {'VARIABLE': [name, VARS[name]]})
        if reporter:
            self.own(reporter, bid)
        return bid

    def change_var(self, name, by=1):
        return self.add('data_changevariableby', {'VALUE': [1, [4, str(by)]]}, {'VARIABLE': [name, VARS[name]]})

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

    def item_of(self, index_input):
        return self.add('data_itemoflist', {'INDEX': index_input}, dict(LIST_FIELD))

    def length(self):
        return self.add('data_lengthoflist', fields=dict(LIST_FIELD))

    def repeat_times(self, times_reporter, body):
        bid = self.add('control_repeat', {'TIMES': [3, times_reporter, [6, '10']]})
        self.own(times_reporter, bid)
        self.substack(bid, body)
        return bid

    def length_minus(self, num2_input):
        ln = self.length()
        sub = self.add('operator_subtract', {'NUM1': [3, ln, [4, '']], 'NUM2': num2_input})
        self.own(ln, sub)
        return sub

    def replace_item(self, index_input, item_input, reporter=None):
        bid = self.add('data_replaceitemoflist', {'INDEX': index_input, 'ITEM': item_input}, dict(LIST_FIELD))
        if reporter:
            self.own(reporter, bid)
        return bid


def build_round(b):
    """W13 的一輪猜數字（不動）。回傳這一輪的積木串。"""
    rand = b.add('operator_random', {'FROM': [1, [4, '1']], 'TO': [1, [4, '100']]})
    set_answer = b.set_var('答案', [3, rand, [10, '']], reporter=rand)
    set_count = b.set_var('次數', b.text(0))
    set_guess = b.set_var('猜測', b.text(0))

    inner_loop = b.add('control_repeat_until')
    cond = b.compare('operator_equals', '猜測', '答案')
    b.blocks[inner_loop]['inputs']['CONDITION'] = [2, cond]
    b.own(cond, inner_loop)
    ask = b.add('sensing_askandwait', {'QUESTION': b.text(QUESTION)})
    answer = b.add('sensing_answer')
    store = b.set_var('猜測', [3, answer, [10, '']], reporter=answer)
    count = b.change_var('次數')
    too_big = b.if_then(b.compare('operator_gt', '猜測', '答案'), [b.say_secs(b.text('太大了'))])
    too_small = b.if_then(b.compare('operator_lt', '猜測', '答案'), [b.say_secs(b.text('太小了'))])
    b.substack(inner_loop, [ask, store, count, too_big, too_small])

    j1 = b.join(b.text('答對了！你猜了'), b.var_in('次數'))
    j2 = b.join([3, j1, [10, '']], b.text('次'), children=[j1])
    say_round = b.say_secs([3, j2, [10, '']], reporter=j2)
    add_record = b.add('data_addtolist', {'ITEM': b.var_in('次數')}, dict(LIST_FIELD))
    return [set_answer, set_count, set_guess, inner_loop, say_round, add_record]


def build_sort(b, bug=None):
    """選擇排序（由小到大）。回傳積木串。"""
    set_minpos = b.set_var('最小值位置', b.var_in('輪次'))
    set_i = b.set_var('i', b.var_in('輪次'))

    # 內層：重複（清單長度 − 輪次）次
    step_i = b.change_var('i')
    left = b.item_of(b.index_var('i'))
    right = b.item_of(b.index_var('最小值位置'))
    cmp = b.add('operator_gt' if bug == 'gt' else 'operator_lt',
                {'OPERAND1': [3, left, [10, '']], 'OPERAND2': [3, right, [10, '']]})
    b.own(left, cmp)
    b.own(right, cmp)
    remember = b.set_var('最小值位置', b.var_in('i'))
    check = b.if_then(cmp, [remember])
    inner_num2 = [1, [4, '1']] if bug == 'inner-minus-1' else [3, [12, '輪次', VARS['輪次']], [4, '']]
    inner = b.repeat_times(b.length_minus(inner_num2), [step_i, check])

    # 交換三步
    if bug == 'no-temp':
        src1 = b.item_of(b.index_var('最小值位置'))
        swap = [
            b.replace_item(b.index_var('輪次'), [3, src1, [10, '']], reporter=src1),
        ]
        src2 = b.item_of(b.index_var('輪次'))
        swap.append(b.replace_item(b.index_var('最小值位置'), [3, src2, [10, '']], reporter=src2))
    else:
        keep = b.item_of(b.index_var('輪次'))
        src = b.item_of(b.index_var('最小值位置'))
        swap = [
            b.set_var('暫存', [3, keep, [10, '']], reporter=keep),
            b.replace_item(b.index_var('輪次'), [3, src, [10, '']], reporter=src),
            b.replace_item(b.index_var('最小值位置'), b.var_in('暫存')),
        ]

    one_round = [set_minpos, set_i, inner] + swap
    set_round = b.set_var('輪次', b.text(1))
    if bug == 'one-round':
        return [set_round] + one_round
    outer = b.repeat_times(b.length_minus([1, [4, '1']]), one_round + [b.change_var('輪次')])
    return [set_round, outer]


def build_script(b, bug=None):
    hat = b.add('event_whenflagclicked', top=(50, 50))
    clear = b.add('data_deletealloflist', fields=dict(LIST_FIELD))

    round_body = build_round(b)
    sort_blocks = build_sort(b, bug)
    if bug == 'sort-inside':
        round_body += sort_blocks
    outer = b.add('control_repeat', {'TIMES': [1, [6, str(ROUNDS)]]})
    b.substack(outer, round_body)

    # 遊戲結束：改成「說出…持續2秒」，不然馬上被最佳成績蓋掉
    ln = b.length()
    e1 = b.join(b.text('遊戲結束！你玩了'), [3, ln, [10, '']], children=[ln])
    e2 = b.join([3, e1, [10, '']], b.text('輪'), children=[e1])
    say_end = b.say_secs([3, e2, [10, '']], reporter=e2)

    # 最佳成績：猜（成績紀錄的第1項）次
    if bug == 'best-count':
        best_in = b.var_in('次數')
        best_children = []
    else:
        first = b.item_of([1, [7, '1']])
        best_in = [3, first, [10, '']]
        best_children = [first]
    k1 = b.join(b.text('最佳成績：猜'), best_in, children=best_children)
    k2 = b.join([3, k1, [10, '']], b.text('次'), children=[k1])
    say_best = b.add('looks_say', {'MESSAGE': [3, k2, [10, '']]})
    b.own(k2, say_best)

    after = [say_end] + ([] if bug == 'sort-inside' else sort_blocks) + [say_best]
    b.chain(hat, [clear, outer] + after, under_hat=True)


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
    out = Path(argv[0]) if argv else ROOT / 'teacher-notes' / 'week14-8-best-solution.sb3'
    write_sb3(build_project(bug), out)
