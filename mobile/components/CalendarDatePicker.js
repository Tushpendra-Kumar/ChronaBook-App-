/**
 * CalendarDatePicker.js
 * Reusable Apple Monochrome (Light & Dark aware) calendar date picker.
 * Zero extra native dependencies — works on Android, iOS, and Web.
 * Supports picking Day, Month, and Year (1920 - 2100) for Birthdays, Tasks, Bills, etc.
 */
import React, { useState, useMemo, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, Modal, StyleSheet, ScrollView,
} from 'react-native';
import { Calendar as CalIcon, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useDarkColors } from '../utils/useThemedStyles';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const parseDateValue = (val, separator = '-') => {
  if (!val || typeof val !== 'string') return null;
  const parts = val.replace(/\//g, '-').split('-');
  if (parts.length === 3) {
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    const y = parseInt(parts[2], 10);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1900 && y <= 2100) {
      return { day: d, month: m - 1, year: y };
    }
  }
  return null;
};

const formatDateValue = (day, monthIdx, year, separator = '-') => {
  const dd = String(day).padStart(2, '0');
  const mm = String(monthIdx + 1).padStart(2, '0');
  return `${dd}${separator}${mm}${separator}${year}`;
};

export function CalendarDatePickerModal({
  visible,
  onClose,
  onSelect,
  value,
  separator = '-',
  title = 'Select Date',
}) {
  const dc = useDarkColors();
  const today = new Date();
  const parsed = parseDateValue(value, separator);

  const [viewMonth, setViewMonth] = useState(parsed ? parsed.month : today.getMonth());
  const [viewYear, setViewYear] = useState(parsed ? parsed.year : today.getFullYear());
  const [yearMode, setYearMode] = useState(false);

  useEffect(() => {
    if (visible) {
      const p = parseDateValue(value, separator);
      const t = new Date();
      setViewMonth(p ? p.month : t.getMonth());
      setViewYear(p ? p.year : t.getFullYear());
      setYearMode(false);
    }
  }, [visible, value, separator]);

  const grid = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  const years = useMemo(() => {
    const list = [];
    for (let y = today.getFullYear() + 15; y >= 1920; y--) list.push(y);
    return list;
  }, []);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => Math.max(1920, y - 1));
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => Math.min(2100, y + 1));
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const pickDay = (d) => {
    if (!d) return;
    onSelect(formatDateValue(d, viewMonth, viewYear, separator));
    onClose();
  };

  const pickToday = () => {
    const t = new Date();
    onSelect(formatDateValue(t.getDate(), t.getMonth(), t.getFullYear(), separator));
    onClose();
  };

  const isSelected = (d) =>
    parsed && d && parsed.day === d && parsed.month === viewMonth && parsed.year === viewYear;

  const isToday = (d) =>
    d && today.getDate() === d && today.getMonth() === viewMonth && today.getFullYear() === viewYear;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          style={[s.card, { backgroundColor: dc.card, borderColor: dc.border }]}
        >
          {/* Header */}
          <View style={s.header}>
            <Text style={[s.title, { color: dc.text }]}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <X size={20} color={dc.muted} />
            </TouchableOpacity>
          </View>

          {/* Month / Year Bar */}
          <View style={s.navRow}>
            <TouchableOpacity
              onPress={prevMonth}
              style={[s.navBtn, { backgroundColor: dc.surface, borderColor: dc.border }]}
            >
              <ChevronLeft size={18} color={dc.text} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setYearMode((v) => !v)}
              style={[s.monthPill, { backgroundColor: dc.surface, borderColor: dc.border }]}
            >
              <Text style={[s.monthPillText, { color: dc.text }]}>
                {MONTHS[viewMonth]} {viewYear} {yearMode ? '▴' : '▾'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={nextMonth}
              style={[s.navBtn, { backgroundColor: dc.surface, borderColor: dc.border }]}
            >
              <ChevronRight size={18} color={dc.text} />
            </TouchableOpacity>
          </View>

          {yearMode ? (
            <ScrollView style={{ maxHeight: 240 }} showsVerticalScrollIndicator={false}>
              <View style={s.yearGrid}>
                {years.map((y) => {
                  const active = y === viewYear;
                  return (
                    <TouchableOpacity
                      key={y}
                      style={[
                        s.yearCell,
                        { backgroundColor: active ? dc.text : dc.surface, borderColor: dc.border },
                      ]}
                      onPress={() => {
                        setViewYear(y);
                        setYearMode(false);
                      }}
                    >
                      <Text style={{ fontSize: 13.5, fontWeight: '700', color: active ? dc.card : dc.text }}>
                        {y}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          ) : (
            <>
              <View style={s.daysRow}>
                {DAYS.map((d) => (
                  <Text key={d} style={[s.dayHead, { color: dc.muted }]}>{d}</Text>
                ))}
              </View>
              <View style={s.grid}>
                {grid.map((d, idx) => {
                  const sel = isSelected(d);
                  const tod = isToday(d);
                  return (
                    <TouchableOpacity
                      key={idx}
                      disabled={!d}
                      onPress={() => pickDay(d)}
                      style={[
                        s.cell,
                        sel && { backgroundColor: dc.text },
                        !sel && tod && { borderWidth: 1.5, borderColor: dc.text },
                      ]}
                    >
                      {d ? (
                        <Text
                          style={[
                            s.cellText,
                            { color: sel ? dc.card : dc.text },
                            (sel || tod) && { fontWeight: '800' },
                          ]}
                        >
                          {d}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {/* Footer Quick Actions */}
          <View style={[s.footer, { borderTopColor: dc.border }]}>
            <TouchableOpacity
              style={[s.footBtn, { backgroundColor: dc.surface, borderColor: dc.border }]}
              onPress={() => { onSelect(''); onClose(); }}
            >
              <Text style={{ color: dc.text, fontWeight: '700', fontSize: 13 }}>Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.footBtn, { backgroundColor: dc.text, borderColor: dc.text }]}
              onPress={pickToday}
            >
              <Text style={{ color: dc.card, fontWeight: '800', fontSize: 13 }}>Today</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

/**
 * Drop-in DatePickerField: tapping anywhere opens the CalendarDatePickerModal.
 */
export default function CalendarDateField({
  value,
  onChange,
  placeholder = 'Select Date (DD-MM-YYYY)',
  separator = '-',
  title = 'Select Date',
  style,
}) {
  const dc = useDarkColors();
  const [open, setOpen] = useState(false);

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => setOpen(true)}
        style={[
          s.field,
          { backgroundColor: dc.surface, borderColor: dc.border },
          style,
        ]}
      >
        <Text style={{ fontSize: 14.5, color: value ? dc.text : dc.placeholder, fontWeight: value ? '600' : '400', flex: 1 }}>
          {value || placeholder}
        </Text>
        <CalIcon size={18} color={dc.icon('#111216')} />
      </TouchableOpacity>
      <CalendarDatePickerModal
        visible={open}
        onClose={() => setOpen(false)}
        onSelect={onChange}
        value={value}
        separator={separator}
        title={title}
      />
    </>
  );
}

const s = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 48,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: { fontSize: 17, fontWeight: '800' },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 8,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthPill: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthPillText: { fontSize: 14, fontWeight: '700' },
  daysRow: { flexDirection: 'row', marginBottom: 6 },
  dayHead: { flex: 1, textAlign: 'center', fontSize: 11.5, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  cellText: { fontSize: 13.5, fontWeight: '600' },
  yearGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', paddingVertical: 4 },
  yearCell: { width: '22.5%', paddingVertical: 9, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  footBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
  },
});
