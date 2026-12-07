export let unlimitedResources = false;

export function isResourceCost(resource){
    return !['Morale', 'Army', 'HellArmy', 'Troops', 'Structs', 'Bool', 'Custom'].includes(resource);
}

export function mountUnlimitedResources(game, onToggle){
    const zh = game.settings.locale.startsWith('zh');
    const label = zh ? '资源无限' : 'Unlimited resources';
    const button = document.createElement('button');
    button.id = 'unlimitedResourcesButton';
    button.type = 'button';
    button.className = 'button is-small';
    button.title = zh ? '升级无需消耗资源，也不受仓储上限限制' : 'Upgrade without spending resources or meeting storage caps';

    function updateButton(){
        const status = zh ? (unlimitedResources ? '开' : '关') : (unlimitedResources ? 'On' : 'Off');
        button.textContent = `${label} · ${status}`;
        button.setAttribute('aria-label', label);
        button.setAttribute('aria-pressed', String(unlimitedResources));
        button.classList.toggle('is-info', unlimitedResources);
    }

    button.addEventListener('click', () => {
        unlimitedResources = !unlimitedResources;
        updateButton();
        onToggle();
    });
    updateButton();
    document.querySelector('#resourceEditorButton').after(button);
}

export function mountResourceEditor(game, persist) {
    const zh = game.settings.locale.startsWith('zh');
    const text = zh ? {
        title: '资源修改器', resource: '资源', amount: '设置数量', apply: '应用', fill: '填至上限',
        close: '关闭', unlimited: '无储量上限', invalid: '请输入有效的非负数，且不要超过储量上限。',
        empty: '当前没有可修改的资源。', saved: '已更新并保存。', saveError: '保存失败，已撤销此次修改。',
        current: '当前数量', limit: '储量上限'
    } : {
        title: 'Resource editor', resource: 'Resource', amount: 'Set amount', apply: 'Apply', fill: 'Fill to cap',
        close: 'Close', unlimited: 'No storage cap', invalid: 'Enter a valid non-negative amount within the storage cap.',
        empty: 'No editable resources are available.', saved: 'Updated and saved.', saveError: 'Save failed. The change was reverted.',
        current: 'Current amount', limit: 'Storage cap'
    };
    const button = document.createElement('button');
    button.id = 'resourceEditorButton';
    button.type = 'button';
    button.className = 'button is-small';
    button.textContent = text.title;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'resourceEditor');
    document.querySelector('#versionLog').before(button);

    const dialog = document.createElement('dialog');
    dialog.id = 'resourceEditor';
    dialog.setAttribute('aria-labelledby', 'resourceEditorTitle');
    dialog.innerHTML = `
        <form novalidate>
            <h2 id="resourceEditorTitle">${text.title}</h2>
            <label for="resourceEditorSelect">${text.resource}</label>
            <select id="resourceEditorSelect" autofocus></select>
            <p data-amount></p>
            <label for="resourceEditorAmount">${text.amount}</label>
            <input id="resourceEditorAmount" type="number" min="0" step="any" required>
            <div class="resource-editor-actions">
                <button class="button is-small is-primary" type="submit">${text.apply}</button>
                <button class="button is-small" data-fill type="button">${text.fill}</button>
                <button class="button is-small" data-close type="button">${text.close}</button>
            </div>
            <p data-status role="status"></p>
        </form>`;
    document.body.append(dialog);

    const form = dialog.querySelector('form');
    const select = dialog.querySelector('select');
    const input = dialog.querySelector('input');
    const details = dialog.querySelector('[data-amount]');
    const status = dialog.querySelector('[data-status]');
    const fill = dialog.querySelector('[data-fill]');
    const apply = dialog.querySelector('[type="submit"]');
    const number = new Intl.NumberFormat(game.settings.locale, { maximumFractionDigits: 4 });
    const isEditable = (key, resource) => resource?.display && Number.isFinite(resource.amount)
        && key !== game.race.species && !(key === 'Food' && game.race.fasting);
    const hasCap = resource => Number.isFinite(resource.max) && resource.max >= 0;
    const selected = () => {
        const resource = game.resource[select.value];
        return isEditable(select.value, resource) ? resource : null;
    };

    function syncAmount() {
        const resource = selected();
        select.disabled = !resource;
        input.disabled = !resource;
        apply.disabled = !resource;
        fill.disabled = !resource || !hasCap(resource);
        input.value = resource ? resource.amount : '';
        if (resource && hasCap(resource)) input.max = resource.max;
        else input.removeAttribute('max');

        details.textContent = resource ? `${text.current} ${number.format(resource.amount)} · ${hasCap(resource)
            ? `${text.limit} ${number.format(resource.max)}` : text.unlimited}` : text.empty;
    }

    function setAmount(value) {
        const resource = selected();
        if (!resource || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER
            || (hasCap(resource) && value > resource.max)) {
            status.textContent = text.invalid;
            return;
        }
        const previous = resource.amount;
        resource.amount = value;
        try {
            persist();
        } catch {
            resource.amount = previous;
            status.textContent = text.saveError;
            return;
        }
        syncAmount();
        status.textContent = text.saved;
    }

    button.addEventListener('click', () => {
        const previous = select.value;
        select.replaceChildren(...Object.entries(game.resource)
            .filter(([key, resource]) => isEditable(key, resource))
            .map(([key, resource]) => new Option(resource.name || key, key)));
        if ([...select.options].some(option => option.value === previous)) select.value = previous;
        status.textContent = '';
        syncAmount();
        dialog.showModal();
    });
    select.addEventListener('change', () => {
        status.textContent = '';
        syncAmount();
    });
    form.addEventListener('submit', event => {
        event.preventDefault();
        setAmount(input.valueAsNumber);
    });
    fill.addEventListener('click', () => {
        const resource = selected();
        if (resource && hasCap(resource)) setAmount(resource.max);
    });
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
}
