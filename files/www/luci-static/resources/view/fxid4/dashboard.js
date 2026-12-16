'use strict';
'require view';
'require rpc';
'require ui';
'require poll';

var callFxid4Status = rpc.declare({
	object: 'fxid4',
	method: 'status',
	params: [ 'fresh' ]
});

var callSetLan1Mode = rpc.declare({
	object: 'fxid4',
	method: 'set_lan1_mode',
	params: [ 'mode' ]
});

var callRedetectLan1 = rpc.declare({
	object: 'fxid4',
	method: 'redetect_lan1'
});

var callLteConnect = rpc.declare({
	object: 'fxid4',
	method: 'lte_connect',
	params: [ 'apn' ]
});

var callLteBand = rpc.declare({
	object: 'fxid4',
	method: 'lte_band',
	params: [ 'band' ]
});

var callLteReset = rpc.declare({
	object: 'fxid4',
	method: 'lte_reset'
});

var callSetLteEnabled = rpc.declare({
	object: 'fxid4',
	method: 'set_lte_enabled',
	params: [ 'enabled' ]
});

function sigBars(bars) {
	var heights = [ 4, 7, 10, 13, 16 ];
	return E('span', { 'class': 'fx-sig-bars' }, heights.map(function(h, i) {
		return E('span', {
			'class': 'fx-sig-bar' + (i < (bars || 0) ? ' on' : ''),
			'style': 'height:' + h + 'px'
		});
	}));
}

return view.extend({
	load: function() {
		return callFxid4Status(true);
	},

	handleModeChange: function(mode) {
		ui.showModal(_('Updating LAN1'), [
			E('p', { 'class': 'spinning' }, _('Applying port configuration...'))
		]);
		return callSetLan1Mode(mode).then(L.bind(function() {
			return new Promise(function(res) { setTimeout(res, 2200); });
		}, this)).then(L.bind(function() {
			ui.hideModal();
			return this.refreshNow(false);
		}, this)).catch(function(err) {
			ui.hideModal();
			ui.addNotification(null, E('p', {}, _('Error: ') + err.message), 'danger');
		});
	},

	handleRedetect: function() {
		ui.showModal(_('Probing LAN1'), [
			E('p', { 'class': 'spinning' }, _('Checking LAN1 for an upstream DHCP server...'))
		]);
		return callRedetectLan1().then(L.bind(function() {
			return new Promise(function(res) { setTimeout(res, 5500); });
		}, this)).then(L.bind(function() {
			ui.hideModal();
			return this.refreshNow(false);
		}, this)).catch(function(err) {
			ui.hideModal();
			ui.addNotification(null, E('p', {}, _('Error: ') + err.message), 'danger');
		});
	},

	handleLteConnect: function() {
		var apnInput = document.getElementById('fx-apn-input');
		var apn = apnInput ? apnInput.value.trim() : '';
		if (!/^[A-Za-z0-9._-]{1,64}$/.test(apn)) {
			ui.addNotification(null, E('p', {}, _('Enter a valid APN (letters, numbers, dot, dash, underscore).')), 'warning');
			return;
		}
		ui.showModal(_('Applying APN'), [
			E('p', { 'class': 'spinning' }, _('Updating modem PDP context...'))
		]);
		return callLteConnect(apn).then(L.bind(function() {
			ui.hideModal();
			ui.addNotification(null, E('p', {}, _('APN "%s" sent to modem.').format(apn)), 'info');
			return new Promise(function(r) { setTimeout(r, 2500); });
		}, this)).then(L.bind(function() {
			return this.refreshNow(true);
		}, this)).catch(function(err) {
			ui.hideModal();
			ui.addNotification(null, E('p', {}, _('LTE connect failed: ') + err.message), 'danger');
		});
	},

	handleLteBand: function() {
		var sel = document.getElementById('fx-band-select');
		var band = sel ? sel.value : '0';
		ui.showModal(_('Setting Band'), [
			E('p', { 'class': 'spinning' }, _('Applying band preference...'))
		]);
		return callLteBand(band).then(L.bind(function() {
			ui.hideModal();
			ui.addNotification(null, E('p', {}, _('Band setting updated.')), 'info');
			return this.refreshNow(true);
		}, this)).catch(function(err) {
			ui.hideModal();
			ui.addNotification(null, E('p', {}, _('Failed: ') + err.message), 'danger');
		});
	},

	handleLteReset: function() {
		if (!confirm(_('Power-cycle the LTE modem on GPIO 6? Cellular data will drop for ~15-20s.')))
			return;
		return callLteReset().then(function() {
			ui.addNotification(null, E('p', {}, _('Modem power-cycle triggered.')), 'info');
		});
	},

	handleLteToggle: function(enable) {
		ui.showModal(enable ? _('Enabling LTE Modem') : _('Disabling LTE Modem'), [
			E('p', { 'class': 'spinning' }, enable ? _('Powering on LTE modem (GPIO 6)...') : _('Powering off LTE modem and disabling interface...'))
		]);
		return callSetLteEnabled(!!enable).then(L.bind(function() {
			return new Promise(function(res) { setTimeout(res, enable ? 4000 : 1500); });
		}, this)).then(L.bind(function() {
			ui.hideModal();
			return this.refreshNow(false);
		}, this)).catch(function(err) {
			ui.hideModal();
			ui.addNotification(null, E('p', {}, _('Error: ') + err.message), 'danger');
		});
	},

	_lastLteEnabled: null,

	lan1StateMeta: function(st) {
		var stateTxt = {
			'wan': _('Active as WAN'),
			'lan': _('Bridged to LAN'),
			'probing': _('Probing DHCP...'),
			'unplugged': _('Unplugged')
		}[st.lan1_state] || st.lan1_state;

		var stateDot = (st.lan1_state == 'wan') ? 'fx-dot wan'
			: (st.lan1_state == 'lan') ? 'fx-dot ok'
			: (st.lan1_state == 'probing') ? 'fx-dot warn'
			: 'fx-dot';

		return { text: stateTxt, dot: stateDot };
	},

	buildPortRows: function(st) {
		return (st.ports || []).filter(function(p) {
			return p.name != 'wan' || p.carrier || st.wan_device == 'wan';
		}).map(function(p) {
			return E('div', { 'class': 'tr' }, [
				E('div', { 'class': 'td', 'style': 'text-align:left;font-weight:600' }, p.name.toUpperCase()),
				E('div', { 'class': 'td', 'style': 'text-align:left' }, p.carrier
					? '%d Mbps %s'.format(p.speed || 0, p.duplex || '')
					: 'No link'),
				E('div', { 'class': 'td', 'style': 'text-align:left' }, p.role == 'wan' ? 'WAN' : p.role.toUpperCase())
			]);
		});
	},

	updateInPlace: function(st) {
		var wanUp = st.wan_net && st.wan_net.up;
		var lteUp = st.lte_net && st.lte_net.up;
		var modem = st.modem || {};
		var meta = this.lan1StateMeta(st);

		var seg = document.getElementById('fx-lan1-seg');
		if (seg) {
			seg.querySelectorAll('button[data-mode]').forEach(function(btn) {
				btn.classList.toggle('active', btn.getAttribute('data-mode') === st.lan1_mode);
			});
		}

		var dotEl = document.getElementById('fx-lan1-dot');
		if (dotEl) dotEl.className = meta.dot;
		var stEl = document.getElementById('fx-lan1-state');
		if (stEl) stEl.textContent = meta.text;

		var portsTbl = document.getElementById('fx-ports-table');
		if (portsTbl) {
			var hdr = portsTbl.firstElementChild;
			var rows = this.buildPortRows(st);
			while (portsTbl.children.length > 1)
				portsTbl.removeChild(portsTbl.lastElementChild);
			rows.forEach(function(r) { portsTbl.appendChild(r); });
		}

		var lteSeg = document.getElementById('fx-lte-seg');
		if (lteSeg) {
			var offBtn = lteSeg.querySelector('button[data-lte="off"]');
			var onBtn = lteSeg.querySelector('button[data-lte="on"]');
			if (offBtn) offBtn.classList.toggle('active', !st.lte_enabled);
			if (onBtn) onBtn.classList.toggle('active', !!st.lte_enabled);
		}

		if (st.lte_enabled) {
			var setText = function(id, txt) {
				var el = document.getElementById(id);
				if (el) el.textContent = txt;
			};
			setText('fx-kv-wan-val', wanUp ? (st.wan_net.ipv4 || 'Up') : 'Down');
			setText('fx-kv-wan-sub', wanUp ? ('GW ' + (st.wan_net.gateway || '-')) : ('Device: ' + (st.wan_device || 'wan')));
			setText('fx-kv-lte-val', lteUp ? (st.lte_net.ipv4 || 'Up') : 'Down');
			setText('fx-kv-lte-sub', lteUp ? ('GW ' + (st.lte_net.gateway || '-')) : 'No lease');
			setText('fx-kv-sig-sub', modem.rssi != null ? ('CSQ ' + modem.rssi) : 'Offline');
			setText('fx-kv-sim-val', modem.sim || '-');
			setText('fx-kv-sim-sub', (modem.operator || modem.reg_text || '-') + (modem.band ? ' · Band ' + modem.band : ''));

			var sigVal = document.getElementById('fx-kv-sig-val');
			if (sigVal) {
				sigVal.innerHTML = '';
				sigVal.appendChild(sigBars(modem.bars));
				sigVal.appendChild(E('span', {}, modem.dbm != null ? '%d dBm'.format(modem.dbm) : '-'));
			}
		}
	},

	refreshNow: function(fresh) {
		return callFxid4Status(!!fresh).then(L.bind(function(st) {
			var root = document.getElementById('fxid4-dashboard-root');
			if (!root)
				return;
			if (root.childNodes.length === 0 || this._lastLteEnabled !== !!st.lte_enabled) {
				var rendered = this.renderBody(st);
				root.innerHTML = '';
				root.appendChild(rendered);
			} else {
				this.updateInPlace(st);
			}
		}, this));
	},

	renderBody: function(st) {
		var self = this;
		self._lastLteEnabled = !!st.lte_enabled;
		var wanUp = st.wan_net && st.wan_net.up;
		var lteUp = st.lte_net && st.lte_net.up;
		var modem = st.modem || {};
		var meta = self.lan1StateMeta(st);

		var modeButtons = [
			{ id: 'auto', label: _('Auto') },
			{ id: 'wan',  label: _('Force WAN') },
			{ id: 'lan',  label: _('Force LAN') }
		].map(function(m) {
			return E('button', {
				'type': 'button',
				'data-mode': m.id,
				'class': 'fx-seg-btn' + (st.lan1_mode == m.id ? ' active' : ''),
				'click': ui.createHandlerFn(self, 'handleModeChange', m.id)
			}, m.label);
		});

		var apnPresets = [ 'smartlte', 'internet', 'http.globe.com.ph', 'minternet' ];
		var portRows = self.buildPortRows(st);

		return E('div', {}, [
			E('div', { 'class': 'fx-panel' }, [
				E('h3', {}, _('LAN1 Combo Port')),
				E('p', { 'class': 'fx-t-sub', 'style': 'margin-bottom:0.8rem' },
					_('Auto mode probes LAN1 on link-up. If an upstream router/switch responds to DHCP, LAN1 is assigned to WAN (metric 10); otherwise it remains bridged in br-lan.')),
				E('div', { 'style': 'display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.9rem;' }, [
					E('div', { 'style': 'display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;' }, [
						E('div', { 'id': 'fx-lan1-seg', 'class': 'fx-seg' }, modeButtons),
						E('span', { 'class': 'fx-t-sub', 'style': 'margin:0;display:inline-flex;align-items:center;gap:0.4rem' }, [
							E('span', { 'id': 'fx-lan1-dot', 'class': meta.dot }),
							E('span', { 'id': 'fx-lan1-state' }, meta.text)
						])
					]),
					E('button', {
						'id': 'fx-redetect-btn',
						'type': 'button',
						'class': 'btn cbi-button',
						'click': ui.createHandlerFn(self, 'handleRedetect')
					}, _('Re-detect LAN1'))
				]),
				E('div', { 'id': 'fx-ports-table', 'class': 'table' }, [
					E('div', { 'class': 'tr cbi-section-table-titles' }, [
						E('div', { 'class': 'th', 'style': 'text-align:left' }, _('Port')),
						E('div', { 'class': 'th', 'style': 'text-align:left' }, _('Link')),
						E('div', { 'class': 'th', 'style': 'text-align:left' }, _('Role'))
					])
				].concat(portRows))
			]),

			E('div', { 'class': 'fx-panel' }, [
				E('div', { 'style': 'display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;border-bottom:1px solid var(--fx-border);padding-bottom:0.55rem;margin-bottom:0.85rem;' }, [
					E('h3', { 'style': 'border:none;padding:0;margin:0;' }, _('Cellular Modem (CAT6)')),
					E('div', { 'id': 'fx-lte-seg', 'class': 'fx-seg' }, [
						E('button', { 'type': 'button', 'data-lte': 'off', 'class': 'fx-seg-btn' + (!st.lte_enabled ? ' active' : ''), 'click': ui.createHandlerFn(self, 'handleLteToggle', false) }, _('Disabled')),
						E('button', { 'type': 'button', 'data-lte': 'on', 'class': 'fx-seg-btn' + (st.lte_enabled ? ' active' : ''), 'click': ui.createHandlerFn(self, 'handleLteToggle', true) }, _('Enabled'))
					])
				])
			].concat(!st.lte_enabled ? [
				E('p', { 'class': 'fx-t-sub', 'style': 'margin:0' }, _('LTE modem is powered off (GPIO 6) and network.lte is disabled. Switch to Enabled if you install an active SIM.'))
			] : [
				E('div', { 'class': 'fx-kv-grid' }, [
					E('div', {}, [
						E('div', { 'class': 'fx-t-label' }, _('Ethernet WAN')),
						E('div', { 'id': 'fx-kv-wan-val', 'class': 'fx-t-val' }, wanUp ? (st.wan_net.ipv4 || 'Up') : 'Down'),
						E('div', { 'id': 'fx-kv-wan-sub', 'class': 'fx-t-sub' }, wanUp ? ('GW ' + (st.wan_net.gateway || '-')) : ('Device: ' + (st.wan_device || 'wan')))
					]),
					E('div', {}, [
						E('div', { 'class': 'fx-t-label' }, _('LTE Data (usb0)')),
						E('div', { 'id': 'fx-kv-lte-val', 'class': 'fx-t-val' }, lteUp ? (st.lte_net.ipv4 || 'Up') : 'Down'),
						E('div', { 'id': 'fx-kv-lte-sub', 'class': 'fx-t-sub' }, lteUp ? ('GW ' + (st.lte_net.gateway || '-')) : 'No lease')
					]),
					E('div', {}, [
						E('div', { 'class': 'fx-t-label' }, _('Signal')),
						E('div', { 'id': 'fx-kv-sig-val', 'class': 'fx-t-val' }, [
							sigBars(modem.bars),
							E('span', {}, modem.dbm != null ? '%d dBm'.format(modem.dbm) : '-')
						]),
						E('div', { 'id': 'fx-kv-sig-sub', 'class': 'fx-t-sub' }, modem.rssi != null ? ('CSQ ' + modem.rssi) : 'Offline')
					]),
					E('div', {}, [
						E('div', { 'class': 'fx-t-label' }, _('SIM / Network')),
						E('div', { 'id': 'fx-kv-sim-val', 'class': 'fx-t-val' }, modem.sim || '-'),
						E('div', { 'id': 'fx-kv-sim-sub', 'class': 'fx-t-sub' }, (modem.operator || modem.reg_text || '-') + (modem.band ? ' · Band ' + modem.band : ''))
					])
				]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, _('APN')),
					E('div', { 'class': 'cbi-value-field' }, [
						E('div', { 'style': 'display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;' }, [
							E('input', { 'id': 'fx-apn-input', 'type': 'text', 'class': 'cbi-input-text', 'placeholder': 'smartlte' }),
							E('button', { 'type': 'button', 'class': 'btn cbi-button cbi-button-apply', 'click': ui.createHandlerFn(self, 'handleLteConnect') }, _('Connect'))
						]),
						E('div', { 'class': 'fx-preset-row' }, apnPresets.map(function(apn) {
							return E('span', {
								'class': 'fx-preset-link',
								'click': function() {
									var inp = document.getElementById('fx-apn-input');
									if (inp) inp.value = apn;
								}
							}, apn);
						}))
					])
				]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, _('Band Lock (AT*BAND)')),
					E('div', { 'class': 'cbi-value-field' }, [
						E('div', { 'style': 'display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;' }, [
							E('select', { 'id': 'fx-band-select', 'class': 'cbi-input-select' }, [
								E('option', { 'value': '0' }, _('Auto (All Bands)')),
								E('option', { 'value': '1' }, _('Band 1 (2100 MHz)')),
								E('option', { 'value': '3' }, _('Band 3 (1800 MHz)')),
								E('option', { 'value': '5' }, _('Band 5 (850 MHz)')),
								E('option', { 'value': '28' }, _('Band 28 (700 MHz)')),
								E('option', { 'value': '40' }, _('Band 40 (2300 MHz TDD)')),
								E('option', { 'value': '41' }, _('Band 41 (2500 MHz TDD)'))
							]),
							E('button', { 'type': 'button', 'class': 'btn cbi-button', 'click': ui.createHandlerFn(self, 'handleLteBand') }, _('Apply'))
						])
					])
				]),
				E('div', { 'class': 'cbi-value cbi-value-last' }, [
					E('label', { 'class': 'cbi-value-title' }, _('Hardware Reset')),
					E('div', { 'class': 'cbi-value-field' }, [
						E('button', {
							'type': 'button',
							'class': 'btn cbi-button cbi-button-negative',
							'click': ui.createHandlerFn(self, 'handleLteReset')
						}, _('Power-Cycle Modem (GPIO 6)'))
					])
				])
			]))
		]);
	},

	render: function(st) {
		var self = this;
		poll.add(function() {
			return self.refreshNow(false);
		}, 6);

		return E('div', {}, [
			E('h2', { 'class': 'fx-page-title' }, _('FX-ID4 Modem & Ports')),
			E('div', { 'id': 'fxid4-dashboard-root' }, [ this.renderBody(st) ])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
