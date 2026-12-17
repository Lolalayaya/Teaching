"""產生第十六週（8年級）排名行動的參考解答 .sb3（Scratchy 建立作業時用這份）。

用法（在 repo 根目錄執行）：
    python teacher-notes/scripts/generate-week16-8-best-sb3.py [輸出路徑] [--bug 名稱]

預設輸出：
    teacher-notes/week16-8-best-solution.sb3

這週接續第十五週的專案，參考解答＝「W15 參考解答照講義改完」（遊戲設定、一輪遊戲直接沿用
generate-week15-8-guard-sb3.py 的 build_setup／build_round／rounds_loop）：
- 最後「說出遊戲結束…」改成「說出…持續2秒」
- 重複（總輪數）次的下面接選擇排序（由小到大：比較用「＜」，變數叫「最小值位置」）
- 最後說「最佳成績：猜（成績紀錄的第1項）次」
- 新變數 輪次、i、最小值位置、暫存 都建在舞台（適用於所有角色）

Scratchy 作業的「模擬玩家輸入」跟 W15 完全一樣：
    「詢問」依序回答：4, 200, 1, 1, 200, 50, 30, 75, 62, 56, 59, 60, 1, 80, 70, 90, 60, 30, 120, 40, 50, 55, 60, 1, 100, 30, 50, 60
    「隨機取數」固定為：60
四輪分別猜 6、2、4、3 次，排序前清單 [6, 2, 4, 3]（要排兩輪才排好，只排一輪是 [2, 6, 4, 3]）。跑完應該是：
成績紀錄 [2, 3, 4, 6]、輪次 4、i 4、最小值位置 3、暫存 4、下限 50、上限 100，角色說「最佳成績：猜2次」。

--bug 只給驗證用（模擬常見錯誤，確認 Scratchy 抓得到）：
    gt             比較符號沒改，還是「＞」（排成由大到小）
    one-round      沒有外層迴圈，只排一輪
    no-temp        交換沒用暫存（直接互相替換）
    inner-minus-1  內層重複寫成「清單長度 − 1」（應該是 − 輪次）
    best-count     最佳成績用「次數」而不是「成績紀錄的第1項」
    sort-inside    排序放進重複（總輪數）次裡面（每輪添加完就排一次）
"""

import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    'w15', Path(__file__).with_name('generate-week15-8-guard-sb3.py'))
w15 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(w15)
w14 = w15.w14

VARS = {**w15.VARS, '輪次': 'var-round-016', 'i': 'var-i-016', '最小值位置': 'var-minpos-016', '暫存': 'var-temp-016'}
LIST_FIELD = w14.LIST_FIELD
BUGS = {'gt', 'one-round', 'no-temp', 'inner-minus-1', 'best-count', 'sort-inside'}


class Blocks(w14.Blocks):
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


def build_sort(b, bug=None):
    """選擇排序（由小到大）。回傳積木串。"""
    set_minpos = b.set_var('最小值位置', b.var_in('輪次'))
    set_i = b.set_var('i', b.var_in('輪次'))

    step_i = b.change_var('i')
    left = b.item_of(b.index_var('i'))
    right = b.item_of(b.index_var('最小值位置'))
    cmp = b.add('operator_gt' if bug == 'gt' else 'operator_lt',
                {'OPERAND1': [3, left, [10, '']], 'OPERAND2': [3, right, [10, '']]})
    b.own(left, cmp)
    b.own(right, cmp)
    check = b.if_then(cmp, [b.set_var('最小值位置', b.var_in('i'))])
    inner_num2 = [1, [4, '1']] if bug == 'inner-minus-1' else [3, [12, '輪次', VARS['輪次']], [4, '']]
    inner = b.repeat_times(b.length_minus(inner_num2), [step_i, check])

    if bug == 'no-temp':
        src1 = b.item_of(b.index_var('最小值位置'))
        src2 = b.item_of(b.index_var('輪次'))
        swap = [
            b.replace_item(b.index_var('輪次'), [3, src1, [10, '']], reporter=src1),
            b.replace_item(b.index_var('最小值位置'), [3, src2, [10, '']], reporter=src2),
        ]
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

    game_setup, ask_range = w15.build_setup(b)
    setup, rest = w15.build_round(b)
    round_body = ask_range + setup + rest
    sort_blocks = build_sort(b, bug)
    if bug == 'sort-inside':
        round_body += sort_blocks
    outer = w15.rounds_loop(b, round_body)

    # 遊戲結束改成「說出…持續2秒」，不然馬上被最佳成績蓋掉
    say_end = w14.say_game_over(b, secs=True)

    if bug == 'best-count':
        best_in, best_children = b.var_in('次數'), []
    else:
        first = b.item_of([1, [7, '1']])
        best_in, best_children = [3, first, [10, '']], [first]
    k1 = b.join(b.text('最佳成績：猜 '), best_in, children=best_children)
    k2 = b.join([3, k1, [10, '']], b.text(' 次'), children=[k1])
    say_best = b.add('looks_say', {'MESSAGE': [3, k2, [10, '']]})
    b.own(k2, say_best)

    after = [say_end] + ([] if bug == 'sort-inside' else sort_blocks) + [say_best]
    b.chain(hat, [clear] + game_setup + [outer] + after, under_hat=True)


if __name__ == '__main__':
    bug, out = w14.parse_args(BUGS, w14.ROOT / 'teacher-notes' / 'week16-8-best-solution.sb3')
    b = Blocks(VARS, prefix='g16')
    build_script(b, bug)
    w14.write_sb3(w14.build_project(b.blocks, VARS), out)
