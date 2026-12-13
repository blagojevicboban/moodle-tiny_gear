// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * The dialog of tiny_gear: choose a model, the animation, rotation and height, and insert or update the element.
 *
 * @module     tiny_gear/ui
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import ModalSaveCancel from 'core/modal_save_cancel';
import ModalEvents from 'core/modal_events';
import Templates from 'core/templates';
import {get_string as getString, get_strings as getStrings} from 'core/str';
import {component} from './common';

const MODELS = [
    {id: 'mechanical_gearbox', clip: 'Run'},
    {id: 'solar_system', clip: 'Orbit'},
    {id: 'human_heart', clip: 'Beat'},
    {id: 'engine_4stroke', clip: 'Cycle'},
    {id: 'nacl_crystal', clip: 'Rotate'},
    {id: 'dc_motor', clip: ''},
    {id: 'plant_cell', clip: ''},
    {id: 'water_molecule', clip: ''},
];

/**
 * Escape text for an HTML attribute or text node.
 *
 * @param {string} text
 * @returns {string}
 */
const esc = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Is the custom URL a glTF file?
 *
 * @param {string} value
 * @returns {boolean}
 */
const validUrl = (value) => /\.(glb|gltf)(\?.*)?$/i.test(value.trim());

/**
 * Build the markup that is stored in the text.
 *
 * @param {Object} values source, clip, autorotate, height, title
 * @param {string} placeholder The text shown in the editor
 * @returns {string}
 */
export const buildHtml = (values, placeholder) => {
    let html = '<div class="gear-embed" data-gear="' + esc(values.source) + '"';
    if (values.clip) {
        html += ' data-clip="' + esc(values.clip) + '"';
    }
    if (values.autorotate) {
        html += ' data-autorotate="1"';
    }
    html += ' data-height="' + values.height + '"';
    if (values.title) {
        html += ' data-title="' + esc(values.title) + '"';
    }
    return html + '>' + esc(placeholder) + '</div>';
};

/**
 * Open the dialog.
 *
 * @param {Object} editor TinyMCE editor
 * @param {Element|null} existing The element that is edited, or null for a new one
 */
export const open = async(editor, existing) => {
    const current = {
        source: existing ? existing.getAttribute('data-gear') : 'library:' + MODELS[0].id + '.glb',
        clip: existing ? (existing.getAttribute('data-clip') || '') : MODELS[0].clip,
        autorotate: existing ? existing.getAttribute('data-autorotate') === '1' : false,
        height: existing ? (parseInt(existing.getAttribute('data-height'), 10) || 360) : 360,
        title: existing ? (existing.getAttribute('data-title') || '') : '',
    };
    const library = current.source.startsWith('library:');
    const names = await getStrings(MODELS.map((m) => ({key: 'model_' + m.id, component})));
    const models = MODELS.map((m, index) => ({
        id: m.id,
        name: names[index],
        value: 'library:' + m.id + '.glb',
        clip: m.clip,
        selected: library && current.source === 'library:' + m.id + '.glb',
    }));
    const body = await Templates.render('tiny_gear/dialog', {
        models,
        customselected: !library,
        customurl: library ? '' : current.source,
        clip: current.clip,
        autorotate: current.autorotate,
        height: current.height,
        title: current.title,
    });
    const modal = await ModalSaveCancel.create({
        title: await getString('dialogtitle', component),
        body,
        show: true,
        removeOnClose: true,
    });
    modal.setSaveButtonText(await getString(existing ? 'update' : 'insert', component));
    const root = modal.getRoot()[0];
    const select = root.querySelector('[data-gear-field="model"]');
    const customrow = root.querySelector('.tiny_gear-custom');
    const customurl = root.querySelector('[data-gear-field="customurl"]');
    const clip = root.querySelector('[data-gear-field="clip"]');
    const error = root.querySelector('[data-gear-field="error"]');
    const sync = () => {
        const custom = select.value === 'custom';
        customrow.hidden = !custom;
        if (!custom) {
            const model = MODELS.find((m) => 'library:' + m.id + '.glb' === select.value);
            if (model && !clip.dataset.touched) {
                clip.value = model.clip;
            }
        }
    };
    clip.addEventListener('input', () => {
        clip.dataset.touched = '1';
    });
    select.addEventListener('change', sync);
    sync();

    modal.getRoot().on(ModalEvents.save, async(e) => {
        const source = select.value === 'custom' ? customurl.value.trim() : select.value;
        if (select.value === 'custom' && !validUrl(source)) {
            e.preventDefault();
            error.textContent = await getString('error_url', component);
            error.hidden = false;
            return;
        }
        const height = Math.min(800, Math.max(200, parseInt(root.querySelector('[data-gear-field="height"]').value, 10) || 360));
        const html = buildHtml({
            source,
            clip: clip.value.trim(),
            autorotate: root.querySelector('[data-gear-field="autorotate"]').checked,
            height,
            title: root.querySelector('[data-gear-field="title"]').value.trim(),
        }, await getString('placeholder', component));
        if (existing) {
            editor.selection.select(existing);
        }
        editor.insertContent(html);
    });
};
