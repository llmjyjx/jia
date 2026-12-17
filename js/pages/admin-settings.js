import { api } from '../data.js';
import { toast } from '../utils.js';

/** 管理端 · 系统配置：站点名称 / 积分手续比例（默认 3%） */
export async function renderAdminSettings(mount, ctx) {
  const { data: settings } = await api.settings.get();
  const siteName = settings?.site_name || '小憩打卡';
  const feeRate = settings?.like_fee_rate ?? 3;

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>系统配置 ⚙️</h1><div class="desc">站点信息与积分规则</div></div>
    </div>
    <div class="card panel" style="max-width:560px">
      <div class="field"><label>站点名称</label>
        <input class="input" id="set-name" value="${String(siteName).replace(/"/g, '&quot;')}" placeholder="例如：小憩打卡" />
        <div class="muted" style="font-size:11px;margin-top:4px">显示在前台首页顶部与登录页</div>
      </div>
      <div class="field"><label>点赞手续费比例（%）</label>
        <input class="input" id="set-fee" type="number" min="0" max="100" step="0.5" value="${feeRate}" />
        <div class="muted" style="font-size:11px;margin-top:4px">点赞消耗 1 分，平台按比例扣除，剩余归被点赞者。默认 3%</div>
      </div>
      <div class="form-error" id="set-err"></div>
      <button class="btn btn-primary" id="set-save" style="margin-top:8px">保存配置</button>
    </div>`;

  mount.querySelector('#set-save').onclick = async () => {
    const errBox = mount.querySelector('#set-err');
    errBox.textContent = '';
    const name = mount.querySelector('#set-name').value.trim();
    let fee = parseFloat(mount.querySelector('#set-fee').value);
    if (!name) return errBox.textContent = '请填写站点名称';
    if (isNaN(fee) || fee < 0 || fee > 100) return errBox.textContent = '手续费比例需在 0 - 100 之间';
    const { error } = await api.settings.set({ site_name: name, like_fee_rate: fee }, ctx.me.id);
    if (error) return errBox.textContent = error.message;
    toast('配置已保存');
  };
}
